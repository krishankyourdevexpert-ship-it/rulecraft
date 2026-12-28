import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { analyzeCodebase, detectConventions } from "../lib/codebase-analyzer";
import {
  checkSkillUpdates,
  discoverGitHubSkills,
  downloadGitHubSkillPreview,
} from "../lib/github-skills";
import {
  detectProjectContext,
  type DetectedProjectContext,
} from "../lib/project-detector";
import {
  detectDuplicateSkills,
  exportEntryAsSkillMd,
  validateSkillMarkdown,
} from "../lib/skill-validator";
import {
  deleteEntry,
  getEntry,
  getOverviewStats,
  isValidCategory,
  listEntries,
  resolveTaskContext,
  searchEntries,
  setEntryEnabled,
  upsertEntry,
} from "../lib/standards";
import {
  analyzeTask,
  buildSpecializedWorkflowPack,
  buildTaskPlan,
} from "../lib/task-workflows";
import { CATEGORIES, PRIORITIES, type Category, type StandardEntry } from "../lib/types";

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

const EXTERNAL_READ_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

const WRITE_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
} as const;

const SERVER_INSTRUCTIONS = [
  "Rulecraft is a strictly read-only global standards & role-workflow MCP server.",
  "When starting ANY task in ANY project, call `resolve_task_context` first (pass `task`, plus `projectPath` when available so installed stack versions and AGENTS.md are detected read-only, and `role` when a specific persona applies).",
  "Non-negotiable global baseline: (1) Git operations are STRICTLY READ-ONLY unless explicitly directed by the user. (2) Follow standard modular code structure, DRY reuse, and minimal diffs. (3) Verify exact installed package versions from project manifests and follow matching latest official docs.",
].join(" ");

function formatErrorResult(message: string) {
  return {
    isError: true as const,
    content: [{ type: "text" as const, text: `Error: ${message}` }],
  };
}

function buildCompactEntrySummary(entry: StandardEntry) {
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

function formatDetectedProjectSection(detected: DetectedProjectContext): string {
  const lines: string[] = [
    "## Detected Project Context (Read-Only)",
    `- **Path**: \`${detected.projectPath}\``,
    `- **Detected Stacks**: ${detected.detectedStacks.length > 0 ? detected.detectedStacks.join(", ") : "none detected"}`,
  ];

  if (detected.keyPackages.length > 0) {
    lines.push(
      `- **Manifest Versions (verify matching latest docs)**: ${detected.keyPackages
        .map((pkg) => `${pkg.name}@${pkg.version}`)
        .join(", ")}`
    );
  }

  if (detected.hasLocalDocs.length > 0) {
    lines.push(`- **Local Docs Available**: ${detected.hasLocalDocs.map((d) => `\`${d}\``).join(", ")}`);
  }

  if (detected.hasAgentsMd && detected.agentsMdPreview) {
    lines.push("", "### Project `AGENTS.md` (Preview)", detected.agentsMdPreview);
  }

  return lines.join("\n");
}

function buildGlobalPolicyBanner(): string {
  return [
    "> **Global Enforcement Baseline**",
    "> - **Git Policy**: Strictly **READ-ONLY** (`git status`, `git diff`, `git log`, `git show`, `git branch` list only). Never run mutating/destructive git commands unless explicitly directed by the user.",
    "> - **Code Structure**: Follow project conventions, reuse existing modules (DRY), keep minimal diffs, zero dead code or debug logs.",
    "> - **Latest Documentation**: Match exact installed package versions from the project manifest and read current local/official docs before coding.",
  ].join("\n");
}

async function buildTaskContextText(params: {
  task: string;
  projectPath?: string;
  stack?: string;
  phase?: string;
  role?: string;
  compact?: boolean;
}): Promise<{ text: string; detected?: DetectedProjectContext }> {
  let detected: DetectedProjectContext | undefined;
  if (params.projectPath) {
    detected = await detectProjectContext(params.projectPath);
  }

  const combinedStack = [params.stack, detected?.detectedStackSummary]
    .filter((v): v is string => Boolean(v && v.trim()))
    .join(", ");

  const resolved = await resolveTaskContext({
    task: params.task,
    stack: combinedStack || undefined,
    phase: params.phase,
    role: params.role,
  });

  const sections: string[] = [buildGlobalPolicyBanner(), ""];
  if (detected) {
    sections.push(formatDetectedProjectSection(detected), "");
  }

  if (params.compact) {
    sections.push(`# Rulecraft Task Context (Compact)`, `**Task**: ${params.task}`);
    if (combinedStack) sections.push(`**Stack**: ${combinedStack}`);
    if (params.phase) sections.push(`**Phase**: ${params.phase}`);
    if (params.role) sections.push(`**Requested Role**: ${params.role}`);
    sections.push(`**Matched Entries**: ${resolved.totalMatched}`, "");

    for (const cat of CATEGORIES) {
      const items = resolved.byCategory[cat];
      if (items.length === 0) continue;
      sections.push(`## ${cat}`);
      for (const item of items) {
        sections.push(
          `- \`${item.category}/${item.slug}\` — **${item.title}** (${item.priority}, score ${item.score}, updated ${item.updatedAt.slice(0, 10)})`
        );
      }
      sections.push("");
    }
  } else {
    sections.push(resolved.summaryMarkdown);
  }

  return { text: sections.join("\n").trim(), detected };
}

function registerRolePrompt(
  server: McpServer,
  name: string,
  title: string,
  description: string,
  roleSlug: string
): void {
  server.registerPrompt(
    name,
    {
      title,
      description,
      argsSchema: {
        task: z.string().optional().describe("Optional task description to execute in this role"),
        projectPath: z.string().optional().describe("Optional absolute path to the active project"),
        stack: z.string().optional().describe("Optional stack hint (e.g. nextjs, laravel, python)"),
      },
    },
    async ({ task, projectPath, stack }) => {
      const { text } = await buildTaskContextText({
        task: task?.trim() || `Act as ${roleSlug} following Rulecraft global standards`,
        projectPath,
        stack,
        role: roleSlug,
      });

      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text,
            },
          },
        ],
      };
    }
  );
}

/**
 * Creates a standalone, strictly read-only Rulecraft MCP server instance.
 * Compatible with any MCP client (Antigravity, Cursor, Claude, VS Code,
 * Windsurf, and LangChain/LangGraph via @langchain/mcp-adapters).
 */
export function createRulecraftMcpServer(): McpServer {
  const server = new McpServer(
    {
      name: "rulecraft",
      version: "0.1.0",
    },
    {
      instructions: SERVER_INSTRUCTIONS,
    }
  );

  // -------------------------------------------------------------------------
  // TOOLS (Strictly Read-Only)
  // -------------------------------------------------------------------------

  server.registerTool(
    "resolve_task_context",
    {
      title: "Resolve Task Context",
      description:
        "Load always-on global rules (git read-only, standard code structure, latest docs verification), role persona, workflow, and requirement-matched skills/design/QA standards for a task. Optionally scans `projectPath` read-only to detect installed stacks and versions.",
      inputSchema: {
        task: z.string().min(2).describe("What task you are starting"),
        projectPath: z
          .string()
          .optional()
          .describe("Optional path to the active project directory for read-only stack/version detection"),
        stack: z.string().optional().describe("Optional explicit stack hint (e.g. nextjs, react, laravel, python)"),
        phase: z.string().optional().describe("Optional dev phase (e.g. plan, design, implement, review, qa)"),
        role: z
          .string()
          .optional()
          .describe("Optional role filter (e.g. fullstack-developer, ui-ux-designer, qa-engineer, senior-engineer)"),
        compact: z
          .boolean()
          .optional()
          .default(false)
          .describe("If true, returns a compact index of matched entries instead of full markdown bodies"),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args) => {
      try {
        const { text } = await buildTaskContextText(args);
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to resolve task context");
      }
    }
  );

  server.registerTool(
    "detect_project_stack",
    {
      title: "Detect Project Stack",
      description:
        "Read-only scan of a project directory's manifests (package.json, composer.json, pyproject.toml, go.mod, Cargo.toml) and local docs (AGENTS.md, README.md) to detect exact stack tags and dependency versions.",
      inputSchema: {
        projectPath: z.string().min(1).describe("Absolute or relative path to the target project directory"),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ projectPath }) => {
      try {
        const detected = await detectProjectContext(projectPath);
        return {
          content: [{ type: "text", text: JSON.stringify(detected, null, 2) }],
        };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to inspect project directory");
      }
    }
  );

  server.registerTool(
    "list_standards",
    {
      title: "List Standards",
      description: "List compact metadata for Rulecraft standards filtered by category, tag, or enabled status.",
      inputSchema: {
        category: z.enum(CATEGORIES).optional().describe("Optional category filter"),
        tag: z.string().optional().describe("Optional exact tag filter"),
        enabledOnly: z.boolean().optional().default(true).describe("Include only enabled entries"),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ category, tag, enabledOnly }) => {
      try {
        const entries = await listEntries({ category, tag, enabledOnly });
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(entries.map(buildCompactEntrySummary), null, 2),
            },
          ],
        };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to list standards");
      }
    }
  );

  server.registerTool(
    "get_standard",
    {
      title: "Get Standard",
      description: "Fetch full frontmatter and markdown content of a single Rulecraft standard entry.",
      inputSchema: {
        category: z.enum(CATEGORIES).describe("Standard category"),
        slug: z.string().min(1).max(80).describe("Entry slug (lowercase alphanumeric and hyphens)"),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ category, slug }) => {
      try {
        const entry = await getEntry(category, slug);
        if (!entry) {
          return formatErrorResult(`Standard not found: ${category}/${slug}`);
        }
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(entry, null, 2),
            },
          ],
        };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to read standard");
      }
    }
  );

  server.registerTool(
    "search_standards",
    {
      title: "Search Standards",
      description: "Search across titles, descriptions, tags, applicability, and markdown bodies of Rulecraft entries.",
      inputSchema: {
        query: z.string().min(1).describe("Search keywords"),
        category: z.enum(CATEGORIES).optional().describe("Optional category filter"),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ query, category }) => {
      try {
        const matches = await searchEntries(query, category);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(matches.map(buildCompactEntrySummary), null, 2),
            },
          ],
        };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to search standards");
      }
    }
  );

  server.registerTool(
    "list_roles",
    {
      title: "List Roles",
      description: "List all enabled agent role personas (Full-Stack Developer, UI/UX Designer, Senior QA Analyst & Engineer, Senior Software Engineer).",
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async () => {
      try {
        const roles = await listEntries({ category: "roles", enabledOnly: true });
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(roles.map(buildCompactEntrySummary), null, 2),
            },
          ],
        };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to list roles");
      }
    }
  );

  // -------------------------------------------------------------------------
  // DEVELOPER SKILLS MANAGEMENT (Read-Only Always Enabled)
  // -------------------------------------------------------------------------

  server.registerTool(
    "skills_list",
    {
      title: "List Skills & Standards",
      description: "List skills/standards with version and source tracking metadata.",
      inputSchema: {
        category: z.enum(CATEGORIES).optional(),
        tag: z.string().optional(),
        enabledOnly: z.boolean().optional().default(false),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ category, tag, enabledOnly }) => {
      try {
        const entries = await listEntries({ category, tag, enabledOnly });
        return {
          content: [{ type: "text", text: JSON.stringify(entries.map(buildCompactEntrySummary), null, 2) }],
        };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to list skills");
      }
    }
  );

  server.registerTool(
    "skills_get",
    {
      title: "Get Skill",
      description: "Retrieve a skill/standard as JSON or portable SKILL.md format.",
      inputSchema: {
        category: z.enum(CATEGORIES).optional().default("skills"),
        slug: z.string().min(1).max(80),
        format: z.enum(["json", "skill-md"]).optional().default("json"),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ category, slug, format }) => {
      try {
        const entry = await getEntry(category, slug);
        if (!entry) return formatErrorResult(`Skill not found: ${category}/${slug}`);
        const text =
          format === "skill-md" ? exportEntryAsSkillMd(entry) : JSON.stringify(entry, null, 2);
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to get skill");
      }
    }
  );

  server.registerTool(
    "skills_search",
    {
      title: "Search Skills",
      description: "Search skills and standards by keyword and optional category.",
      inputSchema: {
        query: z.string().min(1),
        category: z.enum(CATEGORIES).optional(),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ query, category }) => {
      try {
        const matches = await searchEntries(query, category);
        return {
          content: [{ type: "text", text: JSON.stringify(matches.map(buildCompactEntrySummary), null, 2) }],
        };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to search skills");
      }
    }
  );

  server.registerTool(
    "skills_discover",
    {
      title: "Discover GitHub Skills",
      description:
        "Discover external SKILL.md / Markdown skills from trusted GitHub repos (anthropics/skills, vercel-labs/agent-skills, obra/superpowers, agentsmd/agents.md, microsoft/playwright) or a specified owner/repo. Read-only — never executes or installs automatically.",
      inputSchema: {
        repo: z.string().optional().describe("Optional GitHub repo in owner/repo format"),
        query: z.string().optional().describe("Optional path/name filter"),
        maxResults: z.number().int().min(1).max(50).optional().default(20),
      },
      annotations: EXTERNAL_READ_ANNOTATIONS,
    },
    async (args) => {
      try {
        const candidates = await discoverGitHubSkills(args);
        return { content: [{ type: "text", text: JSON.stringify(candidates, null, 2) }] };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to discover GitHub skills");
      }
    }
  );

  server.registerTool(
    "skills_download",
    {
      title: "Preview & Validate GitHub Skill",
      description:
        "Download a single GitHub skill file for inspection, SKILL.md validation, safety scan, and duplicate detection. Preview only — never executes or saves without explicit import approval.",
      inputSchema: {
        repo: z.string().min(3),
        filePath: z.string().min(1),
        ref: z.string().optional().default("HEAD"),
        defaultCategory: z.enum(CATEGORIES).optional().default("skills"),
      },
      annotations: EXTERNAL_READ_ANNOTATIONS,
    },
    async (args) => {
      try {
        const existingEntries = await listEntries();
        const preview = await downloadGitHubSkillPreview({ ...args, existingEntries });
        return { content: [{ type: "text", text: JSON.stringify(preview, null, 2) }] };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to download skill preview");
      }
    }
  );

  server.registerTool(
    "skills_validate",
    {
      title: "Validate SKILL.md",
      description:
        "Validate Rulecraft Markdown or portable SKILL.md YAML frontmatter, semver version, body quality, and safety heuristics (no code execution).",
      inputSchema: {
        markdown: z.string().min(1),
        defaultCategory: z.enum(CATEGORIES).optional().default("skills"),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ markdown, defaultCategory }) => {
      try {
        const result = validateSkillMarkdown(markdown, { defaultCategory });
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to validate skill");
      }
    }
  );

  server.registerTool(
    "skills_detect_duplicates",
    {
      title: "Detect Duplicate Skills",
      description:
        "Scan the Rulecraft library for exact slug/title collisions or high token similarity, optionally checking a new candidate.",
      inputSchema: {
        category: z.enum(CATEGORIES).optional(),
        slug: z.string().optional(),
        title: z.string().optional(),
        description: z.string().optional(),
        tags: z.array(z.string()).optional(),
        threshold: z.number().min(0.2).max(1).optional().default(0.65),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ category, slug, title, description, tags, threshold }) => {
      try {
        const entries = await listEntries();
        const candidate =
          slug && title
            ? { category: category ?? "skills", slug, title, description: description ?? "", tags: tags ?? [] }
            : undefined;
        const duplicates = detectDuplicateSkills(entries, candidate, threshold);
        return { content: [{ type: "text", text: JSON.stringify(duplicates, null, 2) }] };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to detect duplicates");
      }
    }
  );

  server.registerTool(
    "skills_check_updates",
    {
      title: "Check GitHub Skill Updates",
      description: "Check tracked GitHub-sourced skills for newer commits without overwriting local files.",
      annotations: EXTERNAL_READ_ANNOTATIONS,
    },
    async () => {
      try {
        const entries = await listEntries();
        const updates = await checkSkillUpdates(entries);
        return { content: [{ type: "text", text: JSON.stringify(updates, null, 2) }] };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to check skill updates");
      }
    }
  );

  server.registerTool(
    "skills_export",
    {
      title: "Export Skills as SKILL.md",
      description: "Export one skill (by category+slug) or all skills in a category as portable SKILL.md documents.",
      inputSchema: {
        category: z.enum(CATEGORIES).optional(),
        slug: z.string().optional(),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ category, slug }) => {
      try {
        if (category && slug) {
          const entry = await getEntry(category, slug);
          if (!entry) return formatErrorResult(`Skill not found: ${category}/${slug}`);
          return { content: [{ type: "text", text: exportEntryAsSkillMd(entry) }] };
        }
        const entries = await listEntries({ category });
        const bundle = entries.map((e) => ({
          key: `${e.category}/${e.slug}`,
          skillMd: exportEntryAsSkillMd(e),
        }));
        return { content: [{ type: "text", text: JSON.stringify(bundle, null, 2) }] };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to export skills");
      }
    }
  );

  // -------------------------------------------------------------------------
  // PROJECT INTELLIGENCE (Read-Only)
  // -------------------------------------------------------------------------

  server.registerTool(
    "project_detect_stack",
    {
      title: "Project: Detect Stack",
      description: "Alias for `detect_project_stack`: read-only scan of manifests and local docs.",
      inputSchema: { projectPath: z.string().min(1) },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ projectPath }) => {
      try {
        const detected = await detectProjectContext(projectPath);
        return { content: [{ type: "text", text: JSON.stringify(detected, null, 2) }] };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to detect project stack");
      }
    }
  );

  server.registerTool(
    "project_analyze_codebase",
    {
      title: "Project: Analyze Codebase",
      description: "Read-only inspection of directory structure, npm scripts, and reusable helper/service/component files.",
      inputSchema: { projectPath: z.string().min(1) },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ projectPath }) => {
      try {
        const analysis = await analyzeCodebase(projectPath);
        return { content: [{ type: "text", text: JSON.stringify(analysis, null, 2) }] };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to analyze codebase");
      }
    }
  );

  server.registerTool(
    "project_detect_conventions",
    {
      title: "Project: Detect Conventions",
      description: "Read-only detection of TypeScript strict mode, path aliases, linters, formatters, test frameworks, and styling configs.",
      inputSchema: { projectPath: z.string().min(1) },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ projectPath }) => {
      try {
        const conventions = await detectConventions(projectPath);
        return { content: [{ type: "text", text: JSON.stringify(conventions, null, 2) }] };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to detect conventions");
      }
    }
  );

  // -------------------------------------------------------------------------
  // TASK & QUALITY WORKFLOWS (Read-Only)
  // -------------------------------------------------------------------------

  server.registerTool(
    "task_analyze",
    {
      title: "Task: Analyze Intent",
      description: "Classify a task's intent, risk flags, recommended role, and dev phase.",
      inputSchema: { task: z.string().min(2) },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ task }) => {
      return { content: [{ type: "text", text: JSON.stringify(analyzeTask(task), null, 2) }] };
    }
  );

  server.registerTool(
    "task_match_skills",
    {
      title: "Task: Match Skills",
      description: "Return a compact, token-efficient list of Rulecraft skills matching a task and optional stack/role.",
      inputSchema: {
        task: z.string().min(2),
        projectPath: z.string().optional(),
        stack: z.string().optional(),
        phase: z.string().optional(),
        role: z.string().optional(),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args) => {
      try {
        const { text } = await buildTaskContextText({ ...args, compact: true });
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to match skills");
      }
    }
  );

  server.registerTool(
    "task_create_plan",
    {
      title: "Task: Create Plan Pack",
      description: "Generate a phased implementation planning pack grounded in project conventions and Rulecraft standards.",
      inputSchema: {
        task: z.string().min(2),
        projectPath: z.string().optional(),
        stack: z.string().optional(),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args) => {
      try {
        const text = await buildTaskPlan(args);
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to build task plan");
      }
    }
  );

  server.registerTool(
    "task_review_code",
    {
      title: "Task: Code Review Pack",
      description: "Assemble minimal-diff, DRY, dead-code, and security review checklists for a task.",
      inputSchema: {
        task: z.string().min(2),
        stack: z.string().optional(),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ task, stack }) => {
      try {
        const text = await buildSpecializedWorkflowPack({ mode: "review", task, stack });
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to build review pack");
      }
    }
  );

  server.registerTool(
    "task_optimize_code",
    {
      title: "Task: Code Optimization Pack",
      description: "Assemble performance, refactoring, and DRY optimization guidelines for a task.",
      inputSchema: {
        task: z.string().min(2),
        stack: z.string().optional(),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ task, stack }) => {
      try {
        const text = await buildSpecializedWorkflowPack({ mode: "optimize", task, stack });
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to build optimization pack");
      }
    }
  );

  server.registerTool(
    "task_generate_qa_cases",
    {
      title: "Task: QA Test Cases Pack",
      description: "Assemble shift-left BDD, 7-dimension, and regression QA scenario guidelines for a task.",
      inputSchema: {
        task: z.string().min(2),
        stack: z.string().optional(),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ task, stack }) => {
      try {
        const text = await buildSpecializedWorkflowPack({ mode: "qa", task, stack });
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return formatErrorResult(err instanceof Error ? err.message : "Failed to build QA cases pack");
      }
    }
  );

  // -------------------------------------------------------------------------
  // OPT-IN WRITE TOOLS (Gated strictly by RULECRAFT_ALLOW_WRITE=true)
  // Public Vercel /api/mcp leaves this unset -> stays strictly read-only.
  // -------------------------------------------------------------------------

  if (process.env.RULECRAFT_ALLOW_WRITE === "true") {
    server.registerTool(
      "skills_create",
      {
        title: "Create Skill (Write)",
        description: "Validate and create a new skill/standard Markdown entry. Requires RULECRAFT_ALLOW_WRITE=true.",
        inputSchema: {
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
        },
        annotations: WRITE_ANNOTATIONS,
      },
      async (args) => {
        try {
          const entry = await upsertEntry({ ...args, sourceType: "local" });
          return { content: [{ type: "text", text: JSON.stringify(entry, null, 2) }] };
        } catch (err) {
          return formatErrorResult(err instanceof Error ? err.message : "Failed to create skill");
        }
      }
    );

    server.registerTool(
      "skills_update",
      {
        title: "Update Skill (Write)",
        description: "Update an existing skill/standard entry. Requires RULECRAFT_ALLOW_WRITE=true.",
        inputSchema: {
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
        },
        annotations: WRITE_ANNOTATIONS,
      },
      async (args) => {
        try {
          const existing = await getEntry(args.category, args.slug);
          if (!existing) return formatErrorResult(`Skill not found: ${args.category}/${args.slug}`);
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
          return { content: [{ type: "text", text: JSON.stringify(updated, null, 2) }] };
        } catch (err) {
          return formatErrorResult(err instanceof Error ? err.message : "Failed to update skill");
        }
      }
    );

    server.registerTool(
      "skills_delete",
      {
        title: "Delete Skill (Write)",
        description: "Delete a skill/standard entry. Requires RULECRAFT_ALLOW_WRITE=true.",
        inputSchema: {
          category: z.enum(CATEGORIES),
          slug: z.string().min(1).max(80),
        },
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ category, slug }) => {
        try {
          const deleted = await deleteEntry(category, slug);
          if (!deleted) return formatErrorResult(`Skill not found: ${category}/${slug}`);
          return { content: [{ type: "text", text: JSON.stringify({ deleted: true, key: `${category}/${slug}` }) }] };
        } catch (err) {
          return formatErrorResult(err instanceof Error ? err.message : "Failed to delete skill");
        }
      }
    );

    server.registerTool(
      "skills_enable",
      {
        title: "Enable Skill (Write)",
        description: "Enable an existing skill/standard. Requires RULECRAFT_ALLOW_WRITE=true.",
        inputSchema: { category: z.enum(CATEGORIES), slug: z.string().min(1).max(80) },
        annotations: WRITE_ANNOTATIONS,
      },
      async ({ category, slug }) => {
        try {
          const updated = await setEntryEnabled(category, slug, true);
          if (!updated) return formatErrorResult(`Skill not found: ${category}/${slug}`);
          return { content: [{ type: "text", text: JSON.stringify(buildCompactEntrySummary(updated), null, 2) }] };
        } catch (err) {
          return formatErrorResult(err instanceof Error ? err.message : "Failed to enable skill");
        }
      }
    );

    server.registerTool(
      "skills_disable",
      {
        title: "Disable Skill (Write)",
        description: "Disable an existing skill/standard. Requires RULECRAFT_ALLOW_WRITE=true.",
        inputSchema: { category: z.enum(CATEGORIES), slug: z.string().min(1).max(80) },
        annotations: WRITE_ANNOTATIONS,
      },
      async ({ category, slug }) => {
        try {
          const updated = await setEntryEnabled(category, slug, false);
          if (!updated) return formatErrorResult(`Skill not found: ${category}/${slug}`);
          return { content: [{ type: "text", text: JSON.stringify(buildCompactEntrySummary(updated), null, 2) }] };
        } catch (err) {
          return formatErrorResult(err instanceof Error ? err.message : "Failed to disable skill");
        }
      }
    );

    server.registerTool(
      "skills_import",
      {
        title: "Import Validated GitHub Skill (Write)",
        description:
          "Download, validate, safety-check, and save a GitHub SKILL.md into Rulecraft with source attribution. Blocks high-risk skills unless override is explicit. Requires RULECRAFT_ALLOW_WRITE=true.",
        inputSchema: {
          repo: z.string().min(3),
          filePath: z.string().min(1),
          ref: z.string().optional().default("HEAD"),
          defaultCategory: z.enum(CATEGORIES).optional().default("skills"),
        },
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) => {
        try {
          const existingEntries = await listEntries();
          const preview = await downloadGitHubSkillPreview({ ...args, existingEntries });
          if (!preview.validation.valid || !preview.validation.normalized) {
            return formatErrorResult(
              `Skill validation failed: ${preview.validation.issues.map((i) => i.message).join("; ")}`
            );
          }
          if (preview.validation.riskLevel === "high") {
            return formatErrorResult(
              `Blocked high-risk external skill: ${preview.validation.issues.map((i) => i.message).join("; ")}`
            );
          }
          const saved = await upsertEntry(preview.validation.normalized);
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify(
                  { imported: buildCompactEntrySummary(saved), duplicates: preview.duplicates, issues: preview.validation.issues },
                  null,
                  2
                ),
              },
            ],
          };
        } catch (err) {
          return formatErrorResult(err instanceof Error ? err.message : "Failed to import skill");
        }
      }
    );
  }

  // -------------------------------------------------------------------------
  // RESOURCES
  // -------------------------------------------------------------------------

  server.registerResource(
    "overview",
    "rulecraft://overview",
    {
      title: "Rulecraft Library Overview",
      description: "Live statistics and category breakdown of all Rulecraft standards.",
      mimeType: "application/json",
    },
    async (uri) => {
      const stats = await getOverviewStats();
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(stats, null, 2),
          },
        ],
      };
    }
  );

  server.registerResource(
    "global-policy",
    "rulecraft://global-policy",
    {
      title: "Global Always-On Policy",
      description: "Compiled markdown of all enabled always-on global standards (git read-only, dev cycle, latest docs, etc.).",
      mimeType: "text/markdown",
    },
    async (uri) => {
      const enabled = await listEntries({ enabledOnly: true });
      const alwaysOn = enabled.filter((e) => e.alwaysOn);
      const parts = [buildGlobalPolicyBanner(), ""];
      for (const item of alwaysOn) {
        parts.push(`## ${item.title} (\`${item.category}/${item.slug}\` — ${item.priority})`);
        parts.push(item.content, "");
      }
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "text/markdown",
            text: parts.join("\n").trim(),
          },
        ],
      };
    }
  );

  server.registerResource(
    "roles",
    "rulecraft://roles",
    {
      title: "Available Agent Roles",
      description: "JSON list of all enabled role personas and their applicability.",
      mimeType: "application/json",
    },
    async (uri) => {
      const roles = await listEntries({ category: "roles", enabledOnly: true });
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(roles.map(buildCompactEntrySummary), null, 2),
          },
        ],
      };
    }
  );

  server.registerResource(
    "entry",
    new ResourceTemplate("rulecraft://entry/{category}/{slug}", { list: undefined }),
    {
      title: "Rulecraft Standard Entry",
      description: "Read any individual Rulecraft standard markdown file by category and slug.",
      mimeType: "text/markdown",
    },
    async (uri, variables) => {
      const rawCategory = String(variables.category ?? "");
      const slug = String(variables.slug ?? "");
      if (!isValidCategory(rawCategory)) {
        throw new Error(`Invalid category: "${rawCategory}"`);
      }
      const entry = await getEntry(rawCategory as Category, slug);
      if (!entry) {
        throw new Error(`Standard not found: ${rawCategory}/${slug}`);
      }
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "text/markdown",
            text: `# ${entry.title}\n\n${entry.content}`,
          },
        ],
      };
    }
  );

  // -------------------------------------------------------------------------
  // PROMPTS (Role & Workflow Starters)
  // -------------------------------------------------------------------------

  server.registerPrompt(
    "start_task",
    {
      title: "Start Task with Rulecraft",
      description:
        "Assemble global always-on policy, detected project versions, matching role workflow, and requirement-based skills for any task.",
      argsSchema: {
        task: z.string().optional().describe("Optional task description"),
        role: z.string().optional().describe("Role slug (fullstack-developer, ui-ux-designer, qa-engineer, senior-engineer)"),
        stack: z.string().optional().describe("Optional stack hint"),
        phase: z.string().optional().describe("Optional phase (plan, design, implement, review, qa)"),
        projectPath: z.string().optional().describe("Optional active project path for read-only detection"),
      },
    },
    async ({ task, role, stack, phase, projectPath }) => {
      const { text } = await buildTaskContextText({
        task: task?.trim() || "Start task following Rulecraft global standards",
        role,
        stack,
        phase,
        projectPath,
      });
      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text,
            },
          },
        ],
      };
    }
  );

  registerRolePrompt(
    server,
    "role_fullstack_dev",
    "Full-Stack Developer Role",
    "Activate the Full-Stack Developer role with global policy, API/DB/UI standards, and project stack detection.",
    "fullstack-developer"
  );

  registerRolePrompt(
    server,
    "role_ui_ux_designer",
    "Senior UI/UX Designer Role",
    "Activate the Senior UI/UX Designer role with WCAG 2.1/2.2 accessibility and design-system standards.",
    "ui-ux-designer"
  );

  registerRolePrompt(
    server,
    "role_qa_analyst",
    "Senior QA Analyst Role",
    "Activate the Senior QA Analyst & Engineer role with shift-left BDD, 7-dimension, and regression standards.",
    "qa-engineer"
  );

  server.registerPrompt(
    "role_code_review",
    {
      title: "Senior Code Review",
      description: "Activate the code review checklist focused on minimal diff, DRY reuse, dead code elimination, and security.",
      argsSchema: {
        task: z.string().optional().describe("Optional diff or feature to review"),
        projectPath: z.string().optional().describe("Optional project path for read-only context"),
      },
    },
    async ({ task, projectPath }) => {
      const checklist = await getEntry("skills", "code-review-checklist");
      const { text } = await buildTaskContextText({
        task: task?.trim() ? `code review: ${task.trim()}` : "code review following Rulecraft standards",
        phase: "review",
        role: "senior-engineer",
        projectPath,
      });

      const combined = checklist
        ? `${text}\n\n## Explicit Checklist (${checklist.category}/${checklist.slug})\n${checklist.content}`
        : text;

      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: combined,
            },
          },
        ],
      };
    }
  );

  return server;
}
