import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createRulecraftMcpServer } from "../src/mcp/server";

function getFirstText(result: unknown): string {
  const items =
    typeof result === "object" && result !== null && "content" in result && Array.isArray(result.content)
      ? result.content
      : [];
  const first = items[0] as { type?: string; text?: string } | undefined;
  return first?.type === "text" && typeof first.text === "string" ? first.text : "";
}

describe("Rulecraft MCP Server", () => {
  let client: Client;
  let tmpProjectDir: string;
  const originalDataDir = process.env.RULECRAFT_DATA_DIR;

  beforeEach(async () => {
    process.env.RULECRAFT_DATA_DIR = path.resolve(process.cwd(), "data");
    tmpProjectDir = await fs.mkdtemp(path.join(os.tmpdir(), "rulecraft-mcp-proj-"));
    await fs.writeFile(
      path.join(tmpProjectDir, "package.json"),
      JSON.stringify({
        dependencies: { next: "16.5.2", react: "19.3.1" },
        devDependencies: { tailwindcss: "4.3.3", vitest: "^4.1.12" },
      }),
      "utf8"
    );

    const server = createRulecraftMcpServer();
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    client = new Client({ name: "vitest-mcp-client", version: "1.0.0" });

    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  });

  afterEach(async () => {
    await client.close();
    if (originalDataDir === undefined) {
      delete process.env.RULECRAFT_DATA_DIR;
    } else {
      process.env.RULECRAFT_DATA_DIR = originalDataDir;
    }
    await fs.rm(tmpProjectDir, { recursive: true, force: true });
  });

  it("exposes strictly read-only tools", async () => {
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name);

    expect(names).toEqual(
      expect.arrayContaining([
        "resolve_task_context",
        "detect_project_stack",
        "list_standards",
        "get_standard",
        "search_standards",
        "list_roles",
        "skills_list",
        "skills_discover",
        "skills_validate",
        "skills_detect_duplicates",
        "skills_export",
        "project_analyze_codebase",
        "project_detect_conventions",
        "task_analyze",
        "task_create_plan",
        "task_review_code",
        "task_optimize_code",
        "task_generate_qa_cases",
      ])
    );

    // Write tools must be absent when RULECRAFT_ALLOW_WRITE is not enabled
    expect(names).not.toContain("skills_create");
    expect(names).not.toContain("skills_delete");
    expect(names).not.toContain("skills_import");

    for (const tool of tools) {
      expect(tool.annotations?.readOnlyHint).toBe(true);
      expect(tool.annotations?.destructiveHint).toBe(false);
    }
  });

  it("exposes write tools only when RULECRAFT_ALLOW_WRITE=true", async () => {
    const tmpDataDir = await fs.mkdtemp(path.join(os.tmpdir(), "rulecraft-write-data-"));
    const prevAllowWrite = process.env.RULECRAFT_ALLOW_WRITE;
    const prevDataDir = process.env.RULECRAFT_DATA_DIR;
    process.env.RULECRAFT_ALLOW_WRITE = "true";
    process.env.RULECRAFT_DATA_DIR = tmpDataDir;

    const writeServer = createRulecraftMcpServer();
    const [ct, st] = InMemoryTransport.createLinkedPair();
    const writeClient = new Client({ name: "vitest-write-client", version: "1.0.0" });
    await Promise.all([writeServer.connect(st), writeClient.connect(ct)]);

    try {
      const { tools } = await writeClient.listTools();
      const names = tools.map((t) => t.name);
      expect(names).toEqual(
        expect.arrayContaining([
          "skills_create",
          "skills_update",
          "skills_delete",
          "skills_enable",
          "skills_disable",
          "skills_import",
        ])
      );

      const created = await writeClient.callTool({
        name: "skills_create",
        arguments: {
          category: "skills",
          slug: "temp-skill",
          title: "Temp Skill",
          description: "Temporary test skill",
          content: "- Follow clean, minimal, reusable code conventions strictly.",
        },
      });
      expect(created.isError).toBeFalsy();

      const disabled = await writeClient.callTool({
        name: "skills_disable",
        arguments: { category: "skills", slug: "temp-skill" },
      });
      expect(disabled.isError).toBeFalsy();
      expect(JSON.parse(getFirstText(disabled)).enabled).toBe(false);

      const deleted = await writeClient.callTool({
        name: "skills_delete",
        arguments: { category: "skills", slug: "temp-skill" },
      });
      expect(deleted.isError).toBeFalsy();
    } finally {
      await writeClient.close();
      if (prevAllowWrite === undefined) {
        delete process.env.RULECRAFT_ALLOW_WRITE;
      } else {
        process.env.RULECRAFT_ALLOW_WRITE = prevAllowWrite;
      }
      if (prevDataDir === undefined) {
        delete process.env.RULECRAFT_DATA_DIR;
      } else {
        process.env.RULECRAFT_DATA_DIR = prevDataDir;
      }
      await fs.rm(tmpDataDir, { recursive: true, force: true });
    }
  });

  it("resolves global always-on policy, detected stack versions, and requested role", async () => {
    const result = await client.callTool({
      name: "resolve_task_context",
      arguments: {
        task: "Build an authenticated user dashboard with API integration",
        projectPath: tmpProjectDir,
        role: "fullstack-developer",
      },
    });

    expect(result.isError).toBeFalsy();
    const text = getFirstText(result);
    expect(text).toContain("Git Policy");
    expect(text).toContain("READ-ONLY");
    expect(text).toContain("next@16.5.2");
    expect(text).toContain("Full-Stack Developer");
    expect(text).toContain("Latest Documentation & Version Verification");
    expect(text).toContain("Git Read-Only Safety Policy");
  });

  it("returns error results cleanly for missing directories and traversal slugs", async () => {
    const badDir = await client.callTool({
      name: "detect_project_stack",
      arguments: { projectPath: path.join(tmpProjectDir, "missing-dir") },
    });
    expect(badDir.isError).toBe(true);

    const badSlug = await client.callTool({
      name: "get_standard",
      arguments: { category: "skills", slug: "../secret" },
    });
    expect(badSlug.isError).toBe(true);
  });

  it("lists roles including fullstack-developer, designer, and senior QA analyst", async () => {
    const result = await client.callTool({ name: "list_roles", arguments: {} });
    const roles = JSON.parse(getFirstText(result)) as Array<{ slug: string; title: string }>;
    const slugs = roles.map((r) => r.slug);

    expect(slugs).toEqual(
      expect.arrayContaining([
        "fullstack-developer",
        "ui-ux-designer",
        "qa-engineer",
        "senior-engineer",
      ])
    );
  });

  it("serves overview and global-policy resources", async () => {
    const { resources } = await client.listResources();
    const uris = resources.map((r) => r.uri);
    expect(uris).toEqual(
      expect.arrayContaining(["rulecraft://overview", "rulecraft://global-policy", "rulecraft://roles"])
    );

    const globalPolicy = await client.readResource({ uri: "rulecraft://global-policy" });
    const content = globalPolicy.contents[0] as { text?: string };
    expect(content.text).toContain("Git Read-Only Safety Policy");
    expect(content.text).toContain("Latest Documentation & Version Verification");
  });

  it("serves role and task prompts", async () => {
    const { prompts } = await client.listPrompts();
    const promptNames = prompts.map((p) => p.name);
    expect(promptNames).toEqual(
      expect.arrayContaining([
        "start_task",
        "role_fullstack_dev",
        "role_ui_ux_designer",
        "role_qa_analyst",
        "role_code_review",
      ])
    );

    const qaPrompt = await client.getPrompt({
      name: "role_qa_analyst",
      arguments: { task: "Verify checkout edge cases", stack: "nextjs" },
    });
    const firstMsg = qaPrompt.messages[0]?.content as { text?: string };
    expect(firstMsg.text).toContain("Senior QA Analyst & Engineer");

    // Regression: invoking a prompt with no arguments (from UI prompt picker) must succeed
    const emptyArgsPrompt = await client.getPrompt({
      name: "role_fullstack_dev",
      arguments: {},
    });
    const emptyMsg = emptyArgsPrompt.messages[0]?.content as { text?: string };
    expect(emptyMsg.text).toContain("Full-Stack Developer");
    expect(emptyMsg.text).toContain("READ-ONLY");
  });

  it("handles stateless Streamable HTTP POST requests via /api/mcp route", async () => {
    const { POST, GET } = await import("../src/app/api/mcp/route");

    const getRes = await GET();
    expect(getRes.status).toBe(405);

    const req = new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
        params: {},
      }),
    });

    const postRes = await POST(req);
    expect(postRes.status).toBe(200);
    expect(postRes.headers.get("access-control-allow-origin")).toBe("*");
    const payload = (await postRes.json()) as { result?: { tools?: Array<{ name: string }> } };
    const toolNames = payload.result?.tools?.map((t) => t.name) ?? [];
    expect(toolNames).toEqual(expect.arrayContaining(["resolve_task_context", "list_roles"]));

    // Regression: clients sending only Accept: application/json must not get HTTP 406
    const jsonOnlyReq = new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/list",
        params: {},
      }),
    });
    const jsonOnlyRes = await POST(jsonOnlyReq);
    expect(jsonOnlyRes.status).toBe(200);

    const { OPTIONS } = await import("../src/app/api/mcp/route");
    const optRes = await OPTIONS();
    expect(optRes.status).toBe(204);
    expect(optRes.headers.get("access-control-allow-origin")).toBe("*");
  });
});
