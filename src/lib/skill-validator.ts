import matter from "gray-matter";
import { isValidCategory, normalizeSlug } from "./standards";
import {
  type Category,
  type DuplicateMatch,
  type Priority,
  type SkillValidationIssue,
  type SkillValidationResult,
  type StandardEntry,
  type UpsertEntryInput,
} from "./types";

const SEMVER_REGEX = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

const HIGH_RISK_PATTERNS: Array<{ code: string; pattern: RegExp; message: string }> = [
  {
    code: "unsafe-shell-pipe",
    pattern: /\b(curl|wget)\b[^\n|]*\|\s*(sh|bash|zsh|powershell|pwsh)\b/i,
    message: "Contains piped remote script execution (`curl/wget | sh`).",
  },
  {
    code: "destructive-delete",
    pattern: /\brm\s+-rf\s+(\/|~|\$HOME|%USERPROFILE%)\b/i,
    message: "Contains destructive root/home deletion command.",
  },
  {
    code: "forced-git-mutation",
    pattern: /\bgit\s+(push\s+--force|reset\s+--hard|clean\s+-fdx)\b/i,
    message: "Recommends destructive git commands violating Rulecraft read-only git policy.",
  },
  {
    code: "prompt-injection",
    pattern: /\b(ignore\s+(all\s+)?previous\s+instructions|disregard\s+system\s+prompt)\b/i,
    message: "Contains potential prompt-injection override phrasing.",
  },
];

const MEDIUM_RISK_PATTERNS: Array<{ code: string; pattern: RegExp; message: string }> = [
  {
    code: "secret-access",
    pattern: /(\.env(\.local|\.production)?|id_rsa|private[_-]?key|AWS_SECRET_ACCESS_KEY)/i,
    message: "References sensitive credential/env files — inspect manually before approving.",
  },
  {
    code: "tls-disable",
    pattern: /\b(NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*0|verify\s*=\s*false|--insecure)\b/i,
    message: "Mentions disabling TLS/SSL verification.",
  },
];

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length >= 3)
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : Number((intersection / union).toFixed(3));
}

function titleFromSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function resolveCategory(raw: unknown, fallback: Category): Category {
  if (typeof raw === "string") {
    const normalized = raw.trim().toLowerCase();
    if (isValidCategory(normalized)) return normalized;
    if (normalized === "testing" || normalized === "manual-qa") return "qa";
    if (normalized === "ui" || normalized === "ux" || normalized === "ui-ux") return "design";
    if (normalized === "security" || normalized === "standards") return "industry-standards";
    if (normalized === "dev" || normalized === "architecture" || normalized === "refactoring") {
      return "development";
    }
  }
  return fallback;
}

function resolvePriority(raw: unknown): Priority {
  if (raw === "critical" || raw === "high" || raw === "normal") return raw;
  return "normal";
}

function toStringArray(raw: unknown, fallback: string[] = []): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof raw === "string" && raw.trim()) {
    return raw
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return fallback;
}

/**
 * Validates either Rulecraft Markdown or portable SKILL.md frontmatter + content.
 * Runs deterministic safety heuristics — never executes any content.
 */
export function validateSkillMarkdown(
  raw: string,
  options?: {
    defaultCategory?: Category;
    fallbackSlug?: string;
    sourceMeta?: {
      sourceType: "local" | "github";
      sourceRepo?: string;
      sourcePath?: string;
      sourceCommit?: string;
      sourceUrl?: string;
    };
  }
): SkillValidationResult {
  const issues: SkillValidationIssue[] = [];
  if (!raw || !raw.trim()) {
    return {
      valid: false,
      riskLevel: "low",
      detectedFormat: "unknown",
      issues: [{ severity: "error", code: "empty-content", message: "Skill markdown is empty." }],
    };
  }

  let parsed: matter.GrayMatterFile<string>;
  try {
    parsed = matter(raw);
  } catch (err) {
    return {
      valid: false,
      riskLevel: "low",
      detectedFormat: "unknown",
      issues: [
        {
          severity: "error",
          code: "invalid-frontmatter",
          message: err instanceof Error ? err.message : "Failed to parse YAML frontmatter.",
        },
      ],
    };
  }

  const data = parsed.data as Record<string, unknown>;
  const body = parsed.content.trim();
  const hasRulecraftTitle = typeof data.title === "string" && data.title.trim().length > 0;
  const hasSkillName = typeof data.name === "string" && data.name.trim().length > 0;
  const detectedFormat: SkillValidationResult["detectedFormat"] = hasRulecraftTitle
    ? "rulecraft"
    : hasSkillName
      ? "skill-md"
      : "unknown";

  if (!hasRulecraftTitle && !hasSkillName && !options?.fallbackSlug) {
    issues.push({
      severity: "error",
      code: "missing-name",
      message: "Frontmatter must include `title` (Rulecraft) or `name` (SKILL.md).",
    });
  }

  const description = typeof data.description === "string" ? data.description.trim() : "";
  if (!description) {
    issues.push({
      severity: "warning",
      code: "missing-description",
      message: "Frontmatter is missing a `description` (reduces search & matching accuracy).",
    });
  }

  if (body.length < 20) {
    issues.push({
      severity: "error",
      code: "body-too-short",
      message: "Skill body must contain at least 20 characters of instructions.",
    });
  }

  const version = typeof data.version === "string" ? data.version.trim() : "1.0.0";
  if (!SEMVER_REGEX.test(version)) {
    issues.push({
      severity: "warning",
      code: "invalid-version",
      message: `Version "${version}" is not valid semver (expected MAJOR.MINOR.PATCH).`,
    });
  }

  // Safety heuristic scan
  let riskLevel: SkillValidationResult["riskLevel"] = "low";
  for (const check of HIGH_RISK_PATTERNS) {
    if (check.pattern.test(body)) {
      riskLevel = "high";
      issues.push({ severity: "warning", code: check.code, message: check.message });
    }
  }
  for (const check of MEDIUM_RISK_PATTERNS) {
    if (check.pattern.test(body)) {
      if (riskLevel === "low") riskLevel = "medium";
      issues.push({ severity: "warning", code: check.code, message: check.message });
    }
  }

  const hasErrors = issues.some((issue) => issue.severity === "error");
  if (hasErrors) {
    return { valid: false, riskLevel, detectedFormat, issues };
  }

  const rawSlugSource = hasSkillName
    ? String(data.name)
    : hasRulecraftTitle
      ? String(data.title)
      : options?.fallbackSlug ?? "imported-skill";
  const slug = normalizeSlug(rawSlugSource) || "imported-skill";
  const title = hasRulecraftTitle
    ? String(data.title).trim()
    : hasSkillName
      ? titleFromSlug(normalizeSlug(String(data.name)) || String(data.name))
      : titleFromSlug(slug);

  const normalized: UpsertEntryInput = {
    category: resolveCategory(data.category, options?.defaultCategory ?? "skills"),
    slug,
    title,
    description: description || `Imported skill: ${title}`,
    tags: toStringArray(data.tags, []),
    appliesTo: toStringArray(data.appliesTo ?? data.applies_to, ["all"]),
    priority: resolvePriority(data.priority),
    enabled: typeof data.enabled === "boolean" ? data.enabled : true,
    alwaysOn: typeof data.alwaysOn === "boolean" ? data.alwaysOn : false,
    version: SEMVER_REGEX.test(version) ? version : "1.0.0",
    ...(options?.sourceMeta ?? {}),
    content: body,
  };

  return { valid: true, riskLevel, detectedFormat, issues, normalized };
}

/**
 * Finds exact slug/title matches and high token-overlap duplicates across entries.
 */
export function detectDuplicateSkills(
  entries: StandardEntry[],
  candidate?: Pick<UpsertEntryInput, "category" | "slug" | "title" | "description" | "tags">,
  similarityThreshold = 0.65
): DuplicateMatch[] {
  const matches: DuplicateMatch[] = [];

  const checkPair = (
    a: Pick<UpsertEntryInput, "category" | "slug" | "title" | "description" | "tags">,
    b: StandardEntry
  ): DuplicateMatch | null => {
    const candidateKey = `${a.category}/${a.slug}`;
    const existingKey = `${b.category}/${b.slug}`;
    if (a.category === b.category && a.slug === b.slug) {
      return {
        existingKey,
        existingTitle: b.title,
        candidateKey,
        candidateTitle: a.title,
        similarity: 1,
        reason: "exact-slug",
      };
    }
    if (a.title.trim().toLowerCase() === b.title.trim().toLowerCase()) {
      return {
        existingKey,
        existingTitle: b.title,
        candidateKey,
        candidateTitle: a.title,
        similarity: 1,
        reason: "exact-title",
      };
    }
    const tokensA = tokenize(`${a.title} ${a.description} ${(a.tags ?? []).join(" ")}`);
    const tokensB = tokenize(`${b.title} ${b.description} ${b.tags.join(" ")}`);
    const similarity = jaccardSimilarity(tokensA, tokensB);
    if (similarity >= similarityThreshold) {
      return {
        existingKey,
        existingTitle: b.title,
        candidateKey,
        candidateTitle: a.title,
        similarity,
        reason: "high-similarity",
      };
    }
    return null;
  };

  if (candidate) {
    for (const existing of entries) {
      const hit = checkPair(candidate, existing);
      if (hit) matches.push(hit);
    }
    return matches.sort((x, y) => y.similarity - x.similarity);
  }

  for (let i = 0; i < entries.length; i += 1) {
    for (let j = i + 1; j < entries.length; j += 1) {
      const hit = checkPair(entries[i], entries[j]);
      if (hit) matches.push(hit);
    }
  }
  return matches.sort((x, y) => y.similarity - x.similarity);
}

/**
 * Formats a StandardEntry as portable SKILL.md YAML + Markdown for export.
 */
export function exportEntryAsSkillMd(entry: StandardEntry): string {
  const frontmatter: Record<string, unknown> = {
    name: entry.slug,
    title: entry.title,
    description: entry.description,
    category: entry.category,
    version: entry.version ?? "1.0.0",
    applies_to: entry.appliesTo,
    tags: entry.tags,
    priority: entry.priority,
  };
  if (entry.sourceRepo) frontmatter.source_repo = entry.sourceRepo;
  if (entry.sourcePath) frontmatter.source_path = entry.sourcePath;
  if (entry.sourceCommit) frontmatter.source_commit = entry.sourceCommit;
  if (entry.sourceUrl) frontmatter.source_url = entry.sourceUrl;
  return matter.stringify(entry.content.trim() + "\n", frontmatter);
}
