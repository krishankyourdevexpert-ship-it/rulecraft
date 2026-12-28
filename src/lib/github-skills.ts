import path from "node:path";
import { detectDuplicateSkills, validateSkillMarkdown } from "./skill-validator";
import {
  type Category,
  type DuplicateMatch,
  type GitHubSkillCandidate,
  type GitHubUpdateStatus,
  type SkillValidationResult,
  type StandardEntry,
} from "./types";

export const TRUSTED_SKILL_REPOS = [
  "anthropics/skills",
  "vercel-labs/agent-skills",
  "obra/superpowers",
  "agentsmd/agents.md",
  "microsoft/playwright",
] as const;

const GITHUB_API_BASE = "https://api.github.com";
const REPO_REGEX = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

function buildGitHubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "rulecraft-mcp/0.1.0",
  };
  if (process.env.GITHUB_TOKEN?.trim()) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN.trim()}`;
  }
  return headers;
}

function assertValidRepo(repo: string): string {
  const cleaned = repo.trim();
  if (!REPO_REGEX.test(cleaned)) {
    throw new Error(`Invalid GitHub repository format: "${repo}". Expected "owner/repo".`);
  }
  return cleaned;
}

/**
 * Discovers candidate SKILL.md / Markdown skill files from GitHub via the
 * read-only REST API. Never executes or saves anything automatically.
 */
export async function discoverGitHubSkills(options?: {
  repo?: string;
  query?: string;
  maxResults?: number;
}): Promise<GitHubSkillCandidate[]> {
  const reposToScan = options?.repo
    ? [assertValidRepo(options.repo)]
    : [...TRUSTED_SKILL_REPOS];
  const queryLower = options?.query?.trim().toLowerCase() ?? "";
  const limit = Math.min(Math.max(options?.maxResults ?? 20, 1), 50);
  const candidates: GitHubSkillCandidate[] = [];

  for (const repo of reposToScan) {
    if (candidates.length >= limit) break;
    const url = `${GITHUB_API_BASE}/repos/${repo}/git/trees/HEAD?recursive=1`;
    const res = await fetch(url, { headers: buildGitHubHeaders() });
    if (!res.ok) {
      if (options?.repo) {
        throw new Error(`GitHub API error (${res.status}) while reading "${repo}".`);
      }
      continue;
    }

    const data = (await res.json()) as {
      tree?: Array<{ path?: string; type?: string; sha?: string }>;
    };
    const items = Array.isArray(data.tree) ? data.tree : [];

    for (const item of items) {
      if (candidates.length >= limit) break;
      if (item.type !== "blob" || typeof item.path !== "string") continue;
      const lowerPath = item.path.toLowerCase();
      const isSkillFile =
        lowerPath.endsWith("/skill.md") ||
        lowerPath === "skill.md" ||
        lowerPath === "agents.md" ||
        (lowerPath.includes("skills/") && lowerPath.endsWith(".md"));

      if (!isSkillFile) continue;
      if (queryLower && !lowerPath.includes(queryLower) && !repo.toLowerCase().includes(queryLower)) {
        continue;
      }

      const name = path.posix.basename(item.path);
      candidates.push({
        repo,
        path: item.path,
        name,
        sha: typeof item.sha === "string" ? item.sha.slice(0, 12) : "",
        htmlUrl: `https://github.com/${repo}/blob/HEAD/${item.path}`,
        downloadUrl: `https://raw.githubusercontent.com/${repo}/HEAD/${item.path}`,
      });
    }
  }

  return candidates;
}

/**
 * Downloads a single remote skill Markdown file for inspection, validation,
 * and duplicate checking. Returns a preview only — never executes or writes.
 */
export async function downloadGitHubSkillPreview(params: {
  repo: string;
  filePath: string;
  ref?: string;
  defaultCategory?: Category;
  existingEntries: StandardEntry[];
}): Promise<{
  repo: string;
  filePath: string;
  ref: string;
  sourceUrl: string;
  rawMarkdown: string;
  validation: SkillValidationResult;
  duplicates: DuplicateMatch[];
}> {
  const repo = assertValidRepo(params.repo);
  const cleanPath = params.filePath.replace(/^\/+/, "");
  if (!cleanPath || cleanPath.includes("..")) {
    throw new Error(`Invalid file path: "${params.filePath}".`);
  }
  const ref = params.ref?.trim() || "HEAD";
  const rawUrl = `https://raw.githubusercontent.com/${repo}/${encodeURIComponent(ref)}/${cleanPath}`;
  const sourceUrl = `https://github.com/${repo}/blob/${encodeURIComponent(ref)}/${cleanPath}`;

  const res = await fetch(rawUrl, { headers: { "User-Agent": "rulecraft-mcp/0.1.0" } });
  if (!res.ok) {
    throw new Error(`Failed to download "${repo}/${cleanPath}" (HTTP ${res.status}).`);
  }

  const rawMarkdown = await res.text();
  const baseName = path.posix.basename(cleanPath, ".md");
  const fallbackSlug =
    baseName.toLowerCase() === "skill"
      ? path.posix.basename(path.posix.dirname(cleanPath))
      : baseName;

  const validation = validateSkillMarkdown(rawMarkdown, {
    defaultCategory: params.defaultCategory ?? "skills",
    fallbackSlug,
    sourceMeta: {
      sourceType: "github",
      sourceRepo: repo,
      sourcePath: cleanPath,
      sourceUrl,
    },
  });

  const duplicates = validation.normalized
    ? detectDuplicateSkills(params.existingEntries, validation.normalized)
    : [];

  return {
    repo,
    filePath: cleanPath,
    ref,
    sourceUrl,
    rawMarkdown,
    validation,
    duplicates,
  };
}

/**
 * Checks tracked GitHub-sourced skills for newer commits on GitHub.
 */
export async function checkSkillUpdates(
  entries: StandardEntry[]
): Promise<GitHubUpdateStatus[]> {
  const tracked = entries.filter(
    (e) => e.sourceType === "github" && e.sourceRepo && e.sourcePath
  );
  const results: GitHubUpdateStatus[] = [];

  for (const entry of tracked) {
    const repo = entry.sourceRepo!;
    const filePath = entry.sourcePath!;
    const currentCommit = entry.sourceCommit ?? "unknown";
    const key = `${entry.category}/${entry.slug}`;

    try {
      const url = `${GITHUB_API_BASE}/repos/${repo}/commits?path=${encodeURIComponent(filePath)}&per_page=1`;
      const res = await fetch(url, { headers: buildGitHubHeaders() });
      if (!res.ok) {
        results.push({
          key,
          title: entry.title,
          sourceRepo: repo,
          sourcePath: filePath,
          currentCommit,
          latestCommit: null,
          status: "check-failed",
          error: `GitHub API returned HTTP ${res.status}`,
        });
        continue;
      }

      const commits = (await res.json()) as Array<{ sha?: string }>;
      const latestSha = commits[0]?.sha ? commits[0].sha.slice(0, 12) : null;
      const status =
        latestSha && currentCommit !== "unknown" && latestSha.startsWith(currentCommit.slice(0, 7))
          ? "up-to-date"
          : "update-available";

      results.push({
        key,
        title: entry.title,
        sourceRepo: repo,
        sourcePath: filePath,
        currentCommit,
        latestCommit: latestSha,
        status,
      });
    } catch (err) {
      results.push({
        key,
        title: entry.title,
        sourceRepo: repo,
        sourcePath: filePath,
        currentCommit,
        latestCommit: null,
        status: "check-failed",
        error: err instanceof Error ? err.message : "Network error",
      });
    }
  }

  return results;
}
