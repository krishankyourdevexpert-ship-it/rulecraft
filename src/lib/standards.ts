import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import {
  CATEGORIES,
  CATEGORY_META,
  type Category,
  type Priority,
  type ScoredEntry,
  type StandardEntry,
  type TaskContextQuery,
  type TaskContextResult,
  type UpsertEntryInput,
} from "./types";

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{0,79}$/;

export function getDataDir(): string {
  return process.env.RULECRAFT_DATA_DIR
    ? path.resolve(process.env.RULECRAFT_DATA_DIR)
    : path.join(process.cwd(), "data");
}

export function isValidCategory(value: string): value is Category {
  return (CATEGORIES as readonly string[]).includes(value);
}

export function assertValidCategory(category: string): Category {
  if (!isValidCategory(category)) {
    throw new Error(`Invalid category: "${category}". Must be one of: ${CATEGORIES.join(", ")}`);
  }
  return category;
}

export function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function summarizeEntry(entry: StandardEntry) {
  return {
    category: entry.category,
    slug: entry.slug,
    title: entry.title,
    description: entry.description,
    tags: entry.tags,
    appliesTo: entry.appliesTo,
    priority: entry.priority,
    enabled: entry.enabled,
    alwaysOn: entry.alwaysOn,
    updatedAt: entry.updatedAt,
    ...(entry.version ? { version: entry.version } : {}),
    ...(entry.sourceType ? { sourceType: entry.sourceType } : {}),
    ...(entry.sourceRepo ? { sourceRepo: entry.sourceRepo } : {}),
    ...(entry.sourceCommit ? { sourceCommit: entry.sourceCommit } : {}),
  };
}

export function assertValidSlug(slug: string): string {
  if (!SLUG_REGEX.test(slug)) {
    throw new Error(
      `Invalid slug: "${slug}". Use lowercase letters, numbers, and hyphens only (1-80 chars).`
    );
  }
  return slug;
}

function resolveEntryPath(category: Category, slug: string): string {
  assertValidCategory(category);
  assertValidSlug(slug);
  const baseDir = getDataDir();
  const resolved = path.resolve(baseDir, category, `${slug}.md`);
  if (!resolved.startsWith(path.resolve(baseDir) + path.sep)) {
    throw new Error("Path traversal detected");
  }
  return resolved;
}

function parseEntryFile(category: Category, slug: string, raw: string): StandardEntry {
  const parsed = matter(raw);
  const data = parsed.data as Record<string, unknown>;

  const priority: Priority =
    data.priority === "critical" || data.priority === "high" || data.priority === "normal"
      ? data.priority
      : "normal";

  const sourceType =
    data.sourceType === "github" || data.sourceType === "local" ? data.sourceType : undefined;

  return {
    category,
    slug,
    title: typeof data.title === "string" && data.title.trim() ? data.title.trim() : slug,
    description: typeof data.description === "string" ? data.description.trim() : "",
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    appliesTo: Array.isArray(data.appliesTo) ? data.appliesTo.map(String) : ["all"],
    priority,
    enabled: typeof data.enabled === "boolean" ? data.enabled : true,
    alwaysOn: typeof data.alwaysOn === "boolean" ? data.alwaysOn : false,
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : new Date().toISOString(),
    ...(typeof data.version === "string" && data.version.trim() ? { version: data.version.trim() } : {}),
    ...(sourceType ? { sourceType } : {}),
    ...(typeof data.sourceRepo === "string" && data.sourceRepo.trim()
      ? { sourceRepo: data.sourceRepo.trim() }
      : {}),
    ...(typeof data.sourcePath === "string" && data.sourcePath.trim()
      ? { sourcePath: data.sourcePath.trim() }
      : {}),
    ...(typeof data.sourceCommit === "string" && data.sourceCommit.trim()
      ? { sourceCommit: data.sourceCommit.trim() }
      : {}),
    ...(typeof data.sourceUrl === "string" && data.sourceUrl.trim()
      ? { sourceUrl: data.sourceUrl.trim() }
      : {}),
    content: parsed.content.trim(),
  };
}

export async function listEntries(options?: {
  category?: Category;
  tag?: string;
  enabledOnly?: boolean;
}): Promise<StandardEntry[]> {
  const categoriesToRead = options?.category ? [assertValidCategory(options.category)] : [...CATEGORIES];
  const entries: StandardEntry[] = [];

  for (const cat of categoriesToRead) {
    const dir = path.join(getDataDir(), cat);
    let files: string[] = [];
    try {
      files = await fs.readdir(dir);
    } catch {
      continue;
    }

    for (const file of files) {
      if (!file.endsWith(".md")) continue;
      const slug = file.slice(0, -3);
      if (!SLUG_REGEX.test(slug)) continue;

      const raw = await fs.readFile(path.join(dir, file), "utf8");
      const entry = parseEntryFile(cat, slug, raw);

      if (options?.enabledOnly && !entry.enabled) continue;
      if (options?.tag) {
        const needle = options.tag.toLowerCase();
        const hasTag = entry.tags.some((t) => t.toLowerCase() === needle);
        if (!hasTag) continue;
      }

      entries.push(entry);
    }
  }

  const priorityRank: Record<Priority, number> = { critical: 0, high: 1, normal: 2 };
  return entries.sort((a, b) => {
    const pDiff = priorityRank[a.priority] - priorityRank[b.priority];
    if (pDiff !== 0) return pDiff;
    return a.title.localeCompare(b.title);
  });
}

export async function getEntry(category: Category, slug: string): Promise<StandardEntry | null> {
  const filePath = resolveEntryPath(category, slug);
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return parseEntryFile(category, slug, raw);
  } catch {
    return null;
  }
}

export async function upsertEntry(input: UpsertEntryInput): Promise<StandardEntry> {
  const category = assertValidCategory(input.category);
  const slug = assertValidSlug(normalizeSlug(input.slug));
  const filePath = resolveEntryPath(category, slug);

  await fs.mkdir(path.dirname(filePath), { recursive: true });

  const now = new Date().toISOString();
  const frontmatter: Record<string, unknown> = {
    title: input.title.trim(),
    description: input.description.trim(),
    tags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean),
    appliesTo:
      input.appliesTo && input.appliesTo.length > 0
        ? input.appliesTo.map((a) => a.trim()).filter(Boolean)
        : ["all"],
    priority: input.priority ?? "normal",
    enabled: input.enabled ?? true,
    alwaysOn: input.alwaysOn ?? false,
    updatedAt: now,
  };

  if (input.version?.trim()) frontmatter.version = input.version.trim();
  if (input.sourceType) frontmatter.sourceType = input.sourceType;
  if (input.sourceRepo?.trim()) frontmatter.sourceRepo = input.sourceRepo.trim();
  if (input.sourcePath?.trim()) frontmatter.sourcePath = input.sourcePath.trim();
  if (input.sourceCommit?.trim()) frontmatter.sourceCommit = input.sourceCommit.trim();
  if (input.sourceUrl?.trim()) frontmatter.sourceUrl = input.sourceUrl.trim();

  const fileContent = matter.stringify(input.content.trim() + "\n", frontmatter);
  await fs.writeFile(filePath, fileContent, "utf8");

  return {
    category,
    slug,
    title: frontmatter.title as string,
    description: frontmatter.description as string,
    tags: frontmatter.tags as string[],
    appliesTo: frontmatter.appliesTo as string[],
    priority: frontmatter.priority as Priority,
    enabled: frontmatter.enabled as boolean,
    alwaysOn: frontmatter.alwaysOn as boolean,
    updatedAt: now,
    ...(typeof frontmatter.version === "string" ? { version: frontmatter.version } : {}),
    ...(input.sourceType ? { sourceType: input.sourceType } : {}),
    ...(typeof frontmatter.sourceRepo === "string" ? { sourceRepo: frontmatter.sourceRepo } : {}),
    ...(typeof frontmatter.sourcePath === "string" ? { sourcePath: frontmatter.sourcePath } : {}),
    ...(typeof frontmatter.sourceCommit === "string" ? { sourceCommit: frontmatter.sourceCommit } : {}),
    ...(typeof frontmatter.sourceUrl === "string" ? { sourceUrl: frontmatter.sourceUrl } : {}),
    content: input.content.trim(),
  };
}

export async function setEntryEnabled(
  category: Category,
  slug: string,
  enabled: boolean
): Promise<StandardEntry | null> {
  const existing = await getEntry(category, slug);
  if (!existing) return null;
  return upsertEntry({
    ...existing,
    enabled,
  });
}

export async function deleteEntry(category: Category, slug: string): Promise<boolean> {
  const filePath = resolveEntryPath(category, slug);
  try {
    await fs.unlink(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function searchEntries(
  query: string,
  category?: Category
): Promise<StandardEntry[]> {
  const all = await listEntries({ category });
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (terms.length === 0) return all;

  return all
    .map((entry) => {
      const haystack = [
        entry.title,
        entry.description,
        entry.slug,
        entry.tags.join(" "),
        entry.appliesTo.join(" "),
        entry.content,
      ]
        .join(" ")
        .toLowerCase();

      const hits = terms.filter((term) => haystack.includes(term)).length;
      return { entry, hits };
    })
    .filter((item) => item.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .map((item) => item.entry);
}

export async function getOverviewStats(): Promise<{
  total: number;
  enabled: number;
  byCategory: Record<Category, { total: number; enabled: number }>;
}> {
  const all = await listEntries();
  const byCategory = {} as Record<Category, { total: number; enabled: number }>;
  for (const cat of CATEGORIES) {
    byCategory[cat] = { total: 0, enabled: 0 };
  }
  for (const entry of all) {
    byCategory[entry.category].total += 1;
    if (entry.enabled) byCategory[entry.category].enabled += 1;
  }
  return {
    total: all.length,
    enabled: all.filter((e) => e.enabled).length,
    byCategory,
  };
}

export async function resolveTaskContext(query: TaskContextQuery): Promise<TaskContextResult> {
  const enabledEntries = await listEntries({ enabledOnly: true });
  const tokens = `${query.task} ${query.stack ?? ""} ${query.phase ?? ""} ${query.role ?? ""}`
    .toLowerCase()
    .split(/[^a-z0-9+#.-]+/)
    .filter((t) => t.length >= 2);

  const byCategory = {} as Record<Category, ScoredEntry[]>;
  for (const cat of CATEGORIES) {
    byCategory[cat] = [];
  }

  for (const entry of enabledEntries) {
    let score = 0;
    const matchReasons: string[] = [];

    if (entry.alwaysOn) {
      score += 50;
      matchReasons.push("alwaysOn");
    }
    if (entry.priority === "critical") {
      score += 30;
      matchReasons.push("priority:critical");
    } else if (entry.priority === "high") {
      score += 15;
      matchReasons.push("priority:high");
    }

    if (query.role && entry.category === "roles") {
      const roleLower = query.role.toLowerCase();
      if (entry.slug.includes(roleLower) || entry.title.toLowerCase().includes(roleLower)) {
        score += 40;
        matchReasons.push(`role:${query.role}`);
      }
    }

    if (query.stack) {
      const stackLower = query.stack.toLowerCase();
      if (entry.appliesTo.some((a) => stackLower.includes(a.toLowerCase()))) {
        score += 25;
        matchReasons.push(`stack:${query.stack}`);
      }
    }

    const metaText = `${entry.title} ${entry.description} ${entry.tags.join(" ")} ${entry.slug}`.toLowerCase();
    const bodyText = entry.content.toLowerCase();

    let keywordHits = 0;
    for (const token of tokens) {
      if (metaText.includes(token)) {
        score += 12;
        keywordHits += 1;
      } else if (bodyText.includes(token)) {
        score += 4;
        keywordHits += 1;
      }
    }
    if (keywordHits > 0) {
      matchReasons.push(`keywords:${keywordHits}`);
    }

    // Include if alwaysOn, critical, or matched by query/stack/role
    if (score >= 30 || keywordHits > 0) {
      byCategory[entry.category].push({ ...entry, score, matchReasons });
    }
  }

  let totalMatched = 0;
  for (const cat of CATEGORIES) {
    byCategory[cat].sort((a, b) => b.score - a.score);
    // Keep top 4 per category to stay token-efficient
    byCategory[cat] = byCategory[cat].slice(0, 4);
    totalMatched += byCategory[cat].length;
  }

  const sections: string[] = [
    `# Rulecraft Task Context`,
    `**Task**: ${query.task}`,
  ];
  if (query.stack) sections.push(`**Stack**: ${query.stack}`);
  if (query.phase) sections.push(`**Phase**: ${query.phase}`);
  if (query.role) sections.push(`**Requested Role**: ${query.role}`);
  sections.push("");

  for (const cat of CATEGORIES) {
    const items = byCategory[cat];
    if (items.length === 0) continue;
    sections.push(`## ${CATEGORY_META[cat].label}`);
    for (const item of items) {
      const updatedDate = item.updatedAt ? item.updatedAt.slice(0, 10) : "unknown";
      sections.push(
        `### ${item.title} (\`${item.category}/${item.slug}\` — ${item.priority} — updated ${updatedDate})`
      );
      sections.push(item.content);
      sections.push("");
    }
  }

  return {
    query,
    totalMatched,
    byCategory,
    summaryMarkdown: sections.join("\n").trim(),
  };
}
