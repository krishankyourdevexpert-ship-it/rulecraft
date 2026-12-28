import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  detectProjectContext,
  type DetectedProjectContext,
} from "../lib/project-detector";
import {
  getEntry,
  getOverviewStats,
  isValidCategory,
  listEntries,
  resolveTaskContext,
  searchEntries,
} from "../lib/standards";
import { CATEGORIES, type Category, type StandardEntry } from "../lib/types";

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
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
        task: z.string().min(2).describe("Task description to execute in this role"),
        projectPath: z.string().optional().describe("Optional absolute path to the active project"),
        stack: z.string().optional().describe("Optional stack hint (e.g. nextjs, laravel, python)"),
      },
    },
    async ({ task, projectPath, stack }) => {
      const { text } = await buildTaskContextText({
        task,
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
        task: z.string().min(2).describe("Task description"),
        role: z.string().optional().describe("Role slug (fullstack-developer, ui-ux-designer, qa-engineer, senior-engineer)"),
        stack: z.string().optional().describe("Optional stack hint"),
        phase: z.string().optional().describe("Optional phase (plan, design, implement, review, qa)"),
        projectPath: z.string().optional().describe("Optional active project path for read-only detection"),
      },
    },
    async ({ task, role, stack, phase, projectPath }) => {
      const { text } = await buildTaskContextText({ task, role, stack, phase, projectPath });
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
        task: z.string().min(2).describe("What diff or feature to review"),
        projectPath: z.string().optional().describe("Optional project path for read-only context"),
      },
    },
    async ({ task, projectPath }) => {
      const checklist = await getEntry("skills", "code-review-checklist");
      const { text } = await buildTaskContextText({
        task: `code review: ${task}`,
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
