import { tool, type StructuredToolInterface } from "@langchain/core/tools";
import { z } from "zod";
import { analyzeCodebase, detectConventions } from "./codebase-analyzer";
import {
  checkSkillUpdates,
  discoverGitHubSkills,
  downloadGitHubSkillPreview,
} from "./github-skills";
import { detectProjectContext } from "./project-detector";
import {
  detectDuplicateSkills,
  exportEntryAsSkillMd,
  validateSkillMarkdown,
} from "./skill-validator";
import {
  deleteEntry,
  getEntry,
  listEntries,
  resolveTaskContext,
  searchEntries,
  setEntryEnabled,
  summarizeEntry,
  upsertEntry,
} from "./standards";
import {
  analyzeTask,
  buildSpecializedWorkflowPack,
  buildTaskPlan,
} from "./task-workflows";
import { CATEGORIES, PRIORITIES } from "./types";

export const RULECRAFT_TOOL_GROUPS = [
  "core",
  "skills",
  "project",
  "workflow",
  "write",
] as const;

export type RulecraftToolGroup = (typeof RULECRAFT_TOOL_GROUPS)[number];

export interface CreateRulecraftLangChainToolsOptions {
  /**
   * Subset of tool groups to include. Defaults to all read-only groups
   * (`core`, `skills`, `project`, `workflow`). `write` is only included when
   * `allowWrite` is true or `process.env.RULECRAFT_ALLOW_WRITE === "true"`.
   */
  groups?: RulecraftToolGroup[];
  /**
   * Explicit opt-in for write tools (`skills_create`, `skills_update`,
   * `skills_delete`, `skills_enable`, `skills_disable`, `skills_import`).
   */
  allowWrite?: boolean;
}

const READ_ONLY_GROUPS: RulecraftToolGroup[] = [
  "core",
  "skills",
  "project",
  "workflow",
];

function toJson(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

function formatError(err: unknown, fallback: string): string {
  return `Error: ${err instanceof Error ? err.message : fallback}`;
}

async function runSafe(fallback: string, fn: () => Promise<string>): Promise<string> {
  try {
    return await fn();
  } catch (err) {
    return formatError(err, fallback);
  }
}

function buildCoreTools(): StructuredToolInterface[] {
  const resolveTaskContextTool = tool(
    async ({ task, projectPath, stack, phase, role, compact }) =>
      runSafe("Failed to resolve task context", async () => {
        const detected = projectPath ? await detectProjectContext(projectPath) : undefined;
        const combinedStack = [stack, detected?.detectedStackSummary]
          .filter((v): v is string => Boolean(v && v.trim()))
          .join(", ");

        const resolved = await resolveTaskContext({
          task,
          stack: combinedStack || undefined,
          phase,
          role,
        });

        if (compact) {
          return toJson({
            task,
            stack: combinedStack || null,
            phase: phase ?? null,
            role: role ?? null,
            detectedStacks: detected?.detectedStacks ?? [],
            keyPackages: detected?.keyPackages ?? [],
            totalMatched: resolved.totalMatched,
            matches: CATEGORIES.flatMap((cat) =>
              resolved.byCategory[cat].map((item) => ({
                key: `${item.category}/${item.slug}`,
                title: item.title,
                priority: item.priority,
                score: item.score,
                matchReasons: item.matchReasons,
              }))
            ),
          });
        }

        const header = detected
          ? [
              `## Detected Project Context (Read-Only)`,
              `- **Path**: \`${detected.projectPath}\``,
              `- **Detected Stacks**: ${detected.detectedStacks.join(", ") || "none detected"}`,
              ...(detected.keyPackages.length > 0
                ? [
                    `- **Manifest Versions**: ${detected.keyPackages
                      .map((p) => `${p.name}@${p.version}`)
                      .join(", ")}`,
                  ]
                : []),
              "",
            ].join("\n")
          : "";

        return `${header}${resolved.summaryMarkdown}`.trim();
      }),
    {
      name: "resolve_task_context",
      description:
        "Load always-on global rules, role persona, workflow, and requirement-matched skills/design/QA standards for a task. Optionally scans `projectPath` read-only to detect stacks and versions.",
      schema: z.object({
        task: z.string().min(2).describe("What task you are starting"),
        projectPath: z
          .string()
          .optional()
          .describe("Optional project directory path for read-only stack/version detection"),
        stack: z.string().optional().describe("Optional stack hint (e.g. nextjs, laravel-13, python)"),
        phase: z.string().optional().describe("Optional dev phase (plan, design, implement, review, qa)"),
        role: z.string().optional().describe("Optional role slug"),
        compact: z
          .boolean()
          .optional()
          .default(false)
          .describe("Return compact JSON matches instead of full markdown bodies"),
      }),
    }
  );

  const detectProjectStackTool = tool(
    async ({ projectPath }) =>
      runSafe("Failed to inspect project directory", async () => {
        const detected = await detectProjectContext(projectPath);
        return toJson(detected);
      }),
    {
      name: "detect_project_stack",
      description:
        "Read-only scan of a project directory's manifests (package.json, composer.json, pyproject.toml, go.mod, Cargo.toml) and local docs to detect stacks and dependency versions.",
      schema: z.object({
        projectPath: z.string().min(1).describe("Absolute or relative path to the target project directory"),
      }),
    }
  );

  const listStandardsTool = tool(
    async ({ category, tag, enabledOnly }) =>
      runSafe("Failed to list standards", async () => {
        const entries = await listEntries({ category, tag, enabledOnly });
        return toJson(entries.map(summarizeEntry));
      }),
    {
      name: "list_standards",
      description: "List compact metadata for Rulecraft standards filtered by category, tag, or enabled status.",
      schema: z.object({
        category: z.enum(CATEGORIES).optional().describe("Optional category filter"),
        tag: z.string().optional().describe("Optional exact tag filter"),
        enabledOnly: z.boolean().optional().default(true).describe("Include only enabled entries"),
      }),
    }
  );

  const getStandardTool = tool(
    async ({ category, slug }) =>
      runSafe("Failed to read standard", async () => {
        const entry = await getEntry(category, slug);
        if (!entry) return `Error: Standard not found: ${category}/${slug}`;
        return toJson(entry);
      }),
    {
      name: "get_standard",
      description: "Fetch full frontmatter and markdown content of a single Rulecraft standard entry.",
      schema: z.object({
        category: z.enum(CATEGORIES).describe("Standard category"),
        slug: z.string().min(1).max(80).describe("Entry slug (lowercase alphanumeric and hyphens)"),
      }),
    }
  );

  const searchStandardsTool = tool(
    async ({ query, category }) =>
      runSafe("Failed to search standards", async () => {
        const matches = await searchEntries(query, category);
        return toJson(matches.map(summarizeEntry));
      }),
    {
      name: "search_standards",
      description: "Search across titles, descriptions, tags, applicability, and markdown bodies of Rulecraft entries.",
      schema: z.object({
        query: z.string().min(1).describe("Search keywords"),
        category: z.enum(CATEGORIES).optional().describe("Optional category filter"),
      }),
    }
  );

  const listRolesTool = tool(
    async () =>
      runSafe("Failed to list roles", async () => {
        const roles = await listEntries({ category: "roles", enabledOnly: true });
        return toJson(roles.map(summarizeEntry));
      }),
    {
      name: "list_roles",
      description: "List all enabled Rulecraft agent role personas.",
      schema: z.object({}),
    }
  );

  return [
    resolveTaskContextTool,
    detectProjectStackTool,
    listStandardsTool,
    getStandardTool,
    searchStandardsTool,
    listRolesTool,
  ];
}

function buildSkillsTools(): StructuredToolInterface[] {
  const skillsListTool = tool(
    async ({ category, tag, enabledOnly }) =>
      runSafe("Failed to list skills", async () => {
        const entries = await listEntries({ category, tag, enabledOnly });
        return toJson(entries.map(summarizeEntry));
      }),
    {
      name: "skills_list",
      description: "List skills and standards with version and source tracking metadata.",
      schema: z.object({
        category: z.enum(CATEGORIES).optional(),
        tag: z.string().optional(),
        enabledOnly: z.boolean().optional().default(false),
      }),
    }
  );

  const skillsGetTool = tool(
    async ({ category, slug, format }) =>
      runSafe("Failed to get skill", async () => {
        const entry = await getEntry(category, slug);
        if (!entry) return `Error: Skill not found: ${category}/${slug}`;
        return format === "skill-md" ? exportEntryAsSkillMd(entry) : toJson(entry);
      }),
    {
      name: "skills_get",
      description: "Retrieve a skill or standard as JSON or portable SKILL.md format.",
      schema: z.object({
        category: z.enum(CATEGORIES).optional().default("skills"),
        slug: z.string().min(1).max(80),
        format: z.enum(["json", "skill-md"]).optional().default("json"),
      }),
    }
  );

  const skillsSearchTool = tool(
    async ({ query, category }) =>
      runSafe("Failed to search skills", async () => {
        const matches = await searchEntries(query, category);
        return toJson(matches.map(summarizeEntry));
      }),
    {
      name: "skills_search",
      description: "Search skills and standards by keyword and optional category.",
      schema: z.object({
        query: z.string().min(1),
        category: z.enum(CATEGORIES).optional(),
      }),
    }
  );

  const skillsDiscoverTool = tool(
    async (args) =>
      runSafe("Failed to discover GitHub skills", async () => {
        const candidates = await discoverGitHubSkills(args);
        return toJson(candidates);
      }),
    {
      name: "skills_discover",
      description: "Discover external SKILL.md / Markdown skills from trusted GitHub repositories (read-only).",
      schema: z.object({
        repo: z.string().optional().describe("Optional GitHub repo in owner/repo format"),
        query: z.string().optional().describe("Optional path/name filter"),
        maxResults: z.number().int().min(1).max(50).optional().default(20),
      }),
    }
  );

  const skillsDownloadTool = tool(
    async (args) =>
      runSafe("Failed to download skill preview", async () => {
        const existingEntries = await listEntries();
        const preview = await downloadGitHubSkillPreview({ ...args, existingEntries });
        return toJson(preview);
      }),
    {
      name: "skills_download",
      description: "Preview, validate, safety-scan, and duplicate-check a single GitHub skill file without saving.",
      schema: z.object({
        repo: z.string().min(3),
        filePath: z.string().min(1),
        ref: z.string().optional().default("HEAD"),
        defaultCategory: z.enum(CATEGORIES).optional().default("skills"),
      }),
    }
  );

  const skillsValidateTool = tool(
    async ({ markdown, defaultCategory }) =>
      runSafe("Failed to validate skill", async () => {
        const result = validateSkillMarkdown(markdown, { defaultCategory });
        return toJson(result);
      }),
    {
      name: "skills_validate",
      description: "Validate Rulecraft Markdown or portable SKILL.md frontmatter, semver version, and safety heuristics.",
      schema: z.object({
        markdown: z.string().min(1),
        defaultCategory: z.enum(CATEGORIES).optional().default("skills"),
      }),
    }
  );

  const skillsDetectDuplicatesTool = tool(
    async ({ category, slug, title, description, tags, threshold }) =>
      runSafe("Failed to detect duplicates", async () => {
        const entries = await listEntries();
        const candidate =
          slug && title
            ? { category: category ?? "skills", slug, title, description: description ?? "", tags: tags ?? [] }
            : undefined;
        return toJson(detectDuplicateSkills(entries, candidate, threshold));
      }),
    {
      name: "skills_detect_duplicates",
      description: "Scan Rulecraft entries for exact slug/title collisions or high token similarity.",
      schema: z.object({
        category: z.enum(CATEGORIES).optional(),
        slug: z.string().optional(),
        title: z.string().optional(),
        description: z.string().optional(),
        tags: z.array(z.string()).optional(),
        threshold: z.number().min(0.2).max(1).optional().default(0.65),
      }),
    }
  );

  const skillsCheckUpdatesTool = tool(
    async () =>
      runSafe("Failed to check skill updates", async () => {
        const entries = await listEntries();
        return toJson(await checkSkillUpdates(entries));
      }),
    {
      name: "skills_check_updates",
      description: "Check tracked GitHub-sourced skills for newer commits without overwriting local files.",
      schema: z.object({}),
    }
  );

  const skillsExportTool = tool(
    async ({ category, slug }) =>
      runSafe("Failed to export skills", async () => {
        if (category && slug) {
          const entry = await getEntry(category, slug);
          if (!entry) return `Error: Skill not found: ${category}/${slug}`;
          return exportEntryAsSkillMd(entry);
        }
        const entries = await listEntries({ category });
        return toJson(
          entries.map((e) => ({
            key: `${e.category}/${e.slug}`,
            skillMd: exportEntryAsSkillMd(e),
          }))
        );
      }),
    {
      name: "skills_export",
      description: "Export one skill or all skills in a category as portable SKILL.md documents.",
      schema: z.object({
        category: z.enum(CATEGORIES).optional(),
        slug: z.string().optional(),
      }),
    }
  );

  return [
    skillsListTool,
    skillsGetTool,
    skillsSearchTool,
    skillsDiscoverTool,
    skillsDownloadTool,
    skillsValidateTool,
    skillsDetectDuplicatesTool,
    skillsCheckUpdatesTool,
    skillsExportTool,
  ];
}

function buildProjectTools(): StructuredToolInterface[] {
  const analyzeCodebaseTool = tool(
    async ({ projectPath }) =>
      runSafe("Failed to analyze codebase", async () => {
        return toJson(await analyzeCodebase(projectPath));
      }),
    {
      name: "project_analyze_codebase",
      description: "Read-only inspection of directory structure, scripts, and reusable helper/service/component files.",
      schema: z.object({
        projectPath: z.string().min(1),
      }),
    }
  );

  const detectConventionsTool = tool(
    async ({ projectPath }) =>
      runSafe("Failed to detect conventions", async () => {
        return toJson(await detectConventions(projectPath));
      }),
    {
      name: "project_detect_conventions",
      description: "Read-only detection of TypeScript strict mode, path aliases, linters, formatters, test frameworks, and styling configs.",
      schema: z.object({
        projectPath: z.string().min(1),
      }),
    }
  );

  return [analyzeCodebaseTool, detectConventionsTool];
}

function buildWorkflowTools(): StructuredToolInterface[] {
  const taskAnalyzeTool = tool(
    async ({ task }) => toJson(analyzeTask(task)),
    {
      name: "task_analyze",
      description: "Classify a task's intent, risk flags, recommended role, and development phase.",
      schema: z.object({
        task: z.string().min(2),
      }),
    }
  );

  const taskMatchSkillsTool = tool(
    async ({ task, projectPath, stack, phase, role }) =>
      runSafe("Failed to match skills", async () => {
        const detected = projectPath ? await detectProjectContext(projectPath) : undefined;
        const combinedStack = [stack, detected?.detectedStackSummary]
          .filter((v): v is string => Boolean(v && v.trim()))
          .join(", ");
        const resolved = await resolveTaskContext({
          task,
          stack: combinedStack || undefined,
          phase,
          role,
        });
        return toJson({
          task,
          stack: combinedStack || null,
          totalMatched: resolved.totalMatched,
          matches: CATEGORIES.flatMap((cat) =>
            resolved.byCategory[cat].map((item) => ({
              key: `${item.category}/${item.slug}`,
              title: item.title,
              priority: item.priority,
              score: item.score,
              matchReasons: item.matchReasons,
            }))
          ),
        });
      }),
    {
      name: "task_match_skills",
      description: "Return a compact, token-efficient list of Rulecraft skills matching a task and optional stack/role.",
      schema: z.object({
        task: z.string().min(2),
        projectPath: z.string().optional(),
        stack: z.string().optional(),
        phase: z.string().optional(),
        role: z.string().optional(),
      }),
    }
  );

  const taskCreatePlanTool = tool(
    async (args) =>
      runSafe("Failed to build task plan", async () => buildTaskPlan(args)),
    {
      name: "task_create_plan",
      description: "Generate a phased implementation planning pack grounded in project conventions and Rulecraft standards.",
      schema: z.object({
        task: z.string().min(2),
        projectPath: z.string().optional(),
        stack: z.string().optional(),
      }),
    }
  );

  const taskReviewCodeTool = tool(
    async ({ task, stack }) =>
      runSafe("Failed to build review pack", async () =>
        buildSpecializedWorkflowPack({ mode: "review", task, stack })
      ),
    {
      name: "task_review_code",
      description: "Assemble minimal-diff, DRY, dead-code, and security review checklists for a task.",
      schema: z.object({
        task: z.string().min(2),
        stack: z.string().optional(),
      }),
    }
  );

  const taskOptimizeCodeTool = tool(
    async ({ task, stack }) =>
      runSafe("Failed to build optimization pack", async () =>
        buildSpecializedWorkflowPack({ mode: "optimize", task, stack })
      ),
    {
      name: "task_optimize_code",
      description: "Assemble performance, refactoring, and DRY optimization guidelines for a task.",
      schema: z.object({
        task: z.string().min(2),
        stack: z.string().optional(),
      }),
    }
  );

  const taskGenerateQaCasesTool = tool(
    async ({ task, stack }) =>
      runSafe("Failed to build QA cases pack", async () =>
        buildSpecializedWorkflowPack({ mode: "qa", task, stack })
      ),
    {
      name: "task_generate_qa_cases",
      description: "Assemble shift-left BDD, 7-dimension, and regression QA scenario guidelines for a task.",
      schema: z.object({
        task: z.string().min(2),
        stack: z.string().optional(),
      }),
    }
  );

  return [
    taskAnalyzeTool,
    taskMatchSkillsTool,
    taskCreatePlanTool,
    taskReviewCodeTool,
    taskOptimizeCodeTool,
    taskGenerateQaCasesTool,
  ];
}

function buildWriteTools(): StructuredToolInterface[] {
  const skillsCreateTool = tool(
    async (args) =>
      runSafe("Failed to create skill", async () => {
        const entry = await upsertEntry({ ...args, sourceType: "local" });
        return toJson(entry);
      }),
    {
      name: "skills_create",
      description: "Validate and create a new skill/standard Markdown entry. Requires allowWrite/RULECRAFT_ALLOW_WRITE=true.",
      schema: z.object({
        category: z.enum(CATEGORIES),
        slug: z.string().min(1).max(80),
        title: z.string().min(1).max(160),
        description: z.string().min(1).max(400),
        tags: z.array(z.string()).optional().default([]),
        appliesTo: z.array(z.string()).optional().default(["all"]),
        priority: z.enum(PRIORITIES).optional().default("normal"),
        enabled: z.boolean().optional().default(true),
        alwaysOn: z.boolean().optional().default(false),
        version: z.string().optional().default("1.0.0"),
        content: z.string().min(20),
      }),
    }
  );

  const skillsUpdateTool = tool(
    async (args) =>
      runSafe("Failed to update skill", async () => {
        const existing = await getEntry(args.category, args.slug);
        if (!existing) return `Error: Skill not found: ${args.category}/${args.slug}`;
        const updated = await upsertEntry({
          ...existing,
          title: args.title ?? existing.title,
          description: args.description ?? existing.description,
          tags: args.tags ?? existing.tags,
          appliesTo: args.appliesTo ?? existing.appliesTo,
          priority: args.priority ?? existing.priority,
          enabled: args.enabled ?? existing.enabled,
          alwaysOn: args.alwaysOn ?? existing.alwaysOn,
          version: args.version ?? existing.version,
          content: args.content ?? existing.content,
        });
        return toJson(updated);
      }),
    {
      name: "skills_update",
      description: "Update an existing skill/standard entry. Requires allowWrite/RULECRAFT_ALLOW_WRITE=true.",
      schema: z.object({
        category: z.enum(CATEGORIES),
        slug: z.string().min(1).max(80),
        title: z.string().min(1).max(160).optional(),
        description: z.string().max(400).optional(),
        tags: z.array(z.string()).optional(),
        appliesTo: z.array(z.string()).optional(),
        priority: z.enum(PRIORITIES).optional(),
        enabled: z.boolean().optional(),
        alwaysOn: z.boolean().optional(),
        version: z.string().optional(),
        content: z.string().min(20).optional(),
      }),
    }
  );

  const skillsDeleteTool = tool(
    async ({ category, slug }) =>
      runSafe("Failed to delete skill", async () => {
        const deleted = await deleteEntry(category, slug);
        if (!deleted) return `Error: Skill not found: ${category}/${slug}`;
        return toJson({ deleted: true, key: `${category}/${slug}` });
      }),
    {
      name: "skills_delete",
      description: "Delete a skill/standard entry. Requires allowWrite/RULECRAFT_ALLOW_WRITE=true.",
      schema: z.object({
        category: z.enum(CATEGORIES),
        slug: z.string().min(1).max(80),
      }),
    }
  );

  const skillsEnableTool = tool(
    async ({ category, slug }) =>
      runSafe("Failed to enable skill", async () => {
        const updated = await setEntryEnabled(category, slug, true);
        if (!updated) return `Error: Skill not found: ${category}/${slug}`;
        return toJson(summarizeEntry(updated));
      }),
    {
      name: "skills_enable",
      description: "Enable an existing skill/standard. Requires allowWrite/RULECRAFT_ALLOW_WRITE=true.",
      schema: z.object({
        category: z.enum(CATEGORIES),
        slug: z.string().min(1).max(80),
      }),
    }
  );

  const skillsDisableTool = tool(
    async ({ category, slug }) =>
      runSafe("Failed to disable skill", async () => {
        const updated = await setEntryEnabled(category, slug, false);
        if (!updated) return `Error: Skill not found: ${category}/${slug}`;
        return toJson(summarizeEntry(updated));
      }),
    {
      name: "skills_disable",
      description: "Disable an existing skill/standard. Requires allowWrite/RULECRAFT_ALLOW_WRITE=true.",
      schema: z.object({
        category: z.enum(CATEGORIES),
        slug: z.string().min(1).max(80),
      }),
    }
  );

  const skillsImportTool = tool(
    async (args) =>
      runSafe("Failed to import skill", async () => {
        const existingEntries = await listEntries();
        const preview = await downloadGitHubSkillPreview({ ...args, existingEntries });
        if (!preview.validation.valid || !preview.validation.normalized) {
          return `Error: Skill validation failed: ${preview.validation.issues.map((i) => i.message).join("; ")}`;
        }
        if (preview.validation.riskLevel === "high") {
          return `Error: Blocked high-risk external skill: ${preview.validation.issues.map((i) => i.message).join("; ")}`;
        }
        const saved = await upsertEntry(preview.validation.normalized);
        return toJson({
          imported: summarizeEntry(saved),
          duplicates: preview.duplicates,
          issues: preview.validation.issues,
        });
      }),
    {
      name: "skills_import",
      description: "Download, validate, safety-check, and save a GitHub SKILL.md into Rulecraft. Blocks high-risk skills.",
      schema: z.object({
        repo: z.string().min(3),
        filePath: z.string().min(1),
        ref: z.string().optional().default("HEAD"),
        defaultCategory: z.enum(CATEGORIES).optional().default("skills"),
      }),
    }
  );

  return [
    skillsCreateTool,
    skillsUpdateTool,
    skillsDeleteTool,
    skillsEnableTool,
    skillsDisableTool,
    skillsImportTool,
  ];
}

/**
 * Creates typed LangChain tools (`@langchain/core/tools`) wrapping Rulecraft's
 * existing pure library functions with zero duplicate business logic.
 *
 * Strictly read-only by default. Write tools are only included when
 * `allowWrite: true` or `RULECRAFT_ALLOW_WRITE=true`.
 */
export function createRulecraftLangChainTools(
  options: CreateRulecraftLangChainToolsOptions = {}
): StructuredToolInterface[] {
  const allowWrite =
    options.allowWrite ?? process.env.RULECRAFT_ALLOW_WRITE === "true";

  const requestedGroups = options.groups
    ? Array.from(new Set(options.groups))
    : [...READ_ONLY_GROUPS, ...(allowWrite ? (["write"] as const) : [])];

  const tools: StructuredToolInterface[] = [];

  for (const group of requestedGroups) {
    switch (group) {
      case "core":
        tools.push(...buildCoreTools());
        break;
      case "skills":
        tools.push(...buildSkillsTools());
        break;
      case "project":
        tools.push(...buildProjectTools());
        break;
      case "workflow":
        tools.push(...buildWorkflowTools());
        break;
      case "write":
        if (allowWrite) {
          tools.push(...buildWriteTools());
        }
        break;
    }
  }

  return tools;
}
