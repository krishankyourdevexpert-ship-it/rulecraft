# Rulecraft MCP Server Setup

Connect the **Rulecraft MCP Server** (`src/mcp/index.ts`) to any MCP-compatible agentic tool so that every project automatically loads:

- **Strict Git Read-Only Safety Policy** (zero mutating/destructive git commands, zero write tools)
- **Standard Modular Code Structure & DRY Reuse**
- **Latest Installed Version & Documentation Verification** (read-only manifest scan)
- **Role-Based Workflows** (`fullstack-developer`, `ui-ux-designer`, `qa-engineer` / Senior QA Analyst, `senior-engineer`)
- **Requirement-Matched Skills, Hooks, Design, Development, Security & QA Standards**

---

## Quick Test Command

```powershell
npm run mcp
```

*(Uses `stdio` JSON-RPC transport. Startup logs go strictly to `stderr`.)*

---

## Universal Client Configuration (Copy & Paste)

Replace `d:/rulecraft` if you cloned Rulecraft to a different path.

### Antigravity / Gemini CLI (`mcp_config.json`)
### Cursor (`.cursor/mcp.json`)
### Claude Desktop (`claude_desktop_config.json`) / Claude Code (`.mcp.json`)
### Windsurf (`mcp_config.json`)

```json
{
  "mcpServers": {
    "rulecraft": {
      "command": "npx",
      "args": ["--yes", "tsx", "d:/rulecraft/src/mcp/index.ts"],
      "env": {
        "RULECRAFT_DATA_DIR": "d:/rulecraft/data"
      }
    }
  }
}
```

### Remote Vercel URL (Streamable HTTP — no local Node required)

After deploying `src/app/api/mcp/route.ts` to Vercel, any MCP client that supports `serverUrl` / HTTP transport can connect directly:

```json
{
  "mcpServers": {
    "rulecraft": {
      "serverUrl": "https://rulecraft-gilt.vercel.app/api/mcp"
    }
  }
}
```

> **Note**: Remote HTTP mode cannot scan files on your local machine (`detect_project_stack`), so pass `task`, `stack`, and `role` explicitly to `resolve_task_context`. Use local `stdio` mode below if you want automatic local `package.json` / `composer.json` / `AGENTS.md` detection.

### VS Code Copilot (`.vscode/mcp.json`)

```json
{
  "servers": {
    "rulecraft": {
      "type": "stdio",
      "command": "npx",
      "args": ["--yes", "tsx", "d:/rulecraft/src/mcp/index.ts"],
      "env": {
        "RULECRAFT_DATA_DIR": "d:/rulecraft/data"
      }
    }
  }
}
```

---

## Available Tools (Strictly Read-Only)

| Tool | Purpose |
| --- | --- |
| `resolve_task_context` | Primary task-start call: loads global always-on policy, optional read-only `projectPath` stack/version detection, matched role, workflow, skills, design, security, and QA standards. |
| `detect_project_stack` | Read-only scan of `package.json`, `composer.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`, and local docs (`AGENTS.md`, `CLAUDE.md`, `README.md`). |
| `list_standards` | Compact metadata listing filtered by `category`, `tag`, or `enabledOnly`. |
| `get_standard` | Full frontmatter + Markdown content for a single `category/slug`. |
| `search_standards` | Full-text search across all Rulecraft standards. |
| `list_roles` | Lists enabled agent role personas. |

## Available Resources

- `rulecraft://overview` — Live stats and category counts
- `rulecraft://global-policy` — All enabled `alwaysOn` global standards
- `rulecraft://roles` — Enabled role personas
- `rulecraft://entry/{category}/{slug}` — Any individual Markdown entry

## Available Prompts

- `start_task` — Dynamic task kickoff bundle (`task`, optional `role`, `stack`, `phase`, `projectPath`)
- `role_fullstack_dev` — Full-Stack Developer persona + matched stack skills
- `role_ui_ux_designer` — Senior UI/UX Designer persona + WCAG/design-system standards
- `role_qa_analyst` — Senior QA Analyst & Engineer persona + shift-left/regression standards
- `role_code_review` — Senior Code Review checklist (minimal diff, DRY, dead code, security)

---

## LangChain / LangGraph Integration (TypeScript)

### Option 1: Direct Typed LangChain Tools (`@langchain/core`)

Use the built-in tool factory in `src/lib/langchain-tools.ts`, which wraps Rulecraft's core library directly with Zod schemas (strictly read-only by default; pass `{ allowWrite: true }` only when explicitly needed):

```ts
import { createRulecraftLangChainTools } from "./src/lib/langchain-tools";

// All read-only groups (core, skills, project, workflow)
const tools = createRulecraftLangChainTools();

// Or pick specific groups
const plannerTools = createRulecraftLangChainTools({
  groups: ["core", "workflow"],
});
```

### Option 2: Connect via MCP (`@langchain/mcp-adapters`)

Any external LangGraph workflow can also consume the Rulecraft MCP server over stdio or HTTP:

```ts
import { MCPAdapter } from "@langchain/mcp-adapters";

const adapter = new MCPAdapter({
  servers: {
    rulecraft: {
      transport: "stdio",
      command: "npx",
      args: ["--yes", "tsx", "d:/rulecraft/src/mcp/index.ts"],
      env: { RULECRAFT_DATA_DIR: "d:/rulecraft/data" },
    },
  },
});

const tools = await adapter.listTools();
```
