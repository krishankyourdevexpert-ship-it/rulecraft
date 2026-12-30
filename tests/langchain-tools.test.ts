import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createRulecraftLangChainTools } from "../src/lib/langchain-tools";

function findTool(tools: ReturnType<typeof createRulecraftLangChainTools>, name: string) {
  const found = tools.find((t) => t.name === name);
  if (!found) {
    throw new Error(`Expected tool "${name}" to be registered`);
  }
  return found;
}

describe("createRulecraftLangChainTools", () => {
  let tmpProjectDir: string;
  const originalDataDir = process.env.RULECRAFT_DATA_DIR;
  const originalAllowWrite = process.env.RULECRAFT_ALLOW_WRITE;

  beforeEach(async () => {
    process.env.RULECRAFT_DATA_DIR = path.resolve(process.cwd(), "data");
    delete process.env.RULECRAFT_ALLOW_WRITE;
    tmpProjectDir = await fs.mkdtemp(path.join(os.tmpdir(), "rulecraft-lc-proj-"));
    await fs.writeFile(
      path.join(tmpProjectDir, "composer.json"),
      JSON.stringify({
        require: {
          php: "^8.4",
          "laravel/framework": "^13.0",
        },
        "require-dev": {
          "pestphp/pest": "^3.0",
        },
      }),
      "utf8"
    );
  });

  afterEach(async () => {
    if (originalDataDir === undefined) {
      delete process.env.RULECRAFT_DATA_DIR;
    } else {
      process.env.RULECRAFT_DATA_DIR = originalDataDir;
    }
    if (originalAllowWrite === undefined) {
      delete process.env.RULECRAFT_ALLOW_WRITE;
    } else {
      process.env.RULECRAFT_ALLOW_WRITE = originalAllowWrite;
    }
    await fs.rm(tmpProjectDir, { recursive: true, force: true });
  });

  it("registers strictly read-only tools by default", () => {
    const tools = createRulecraftLangChainTools();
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
        "skills_validate",
        "skills_detect_duplicates",
        "project_analyze_codebase",
        "project_detect_conventions",
        "task_analyze",
        "task_match_skills",
        "task_create_plan",
        "task_review_code",
        "task_optimize_code",
        "task_generate_qa_cases",
      ])
    );

    expect(names).not.toContain("skills_create");
    expect(names).not.toContain("skills_update");
    expect(names).not.toContain("skills_delete");
    expect(names).not.toContain("skills_import");
  });

  it("supports filtering tools by group and blocks write group unless allowWrite is true", () => {
    const coreAndWorkflow = createRulecraftLangChainTools({
      groups: ["core", "workflow", "write"],
    });
    const names = coreAndWorkflow.map((t) => t.name);
    expect(names).toContain("resolve_task_context");
    expect(names).toContain("task_analyze");
    expect(names).not.toContain("skills_list");
    expect(names).not.toContain("skills_create");
  });

  it("executes core read-only tools and matches Laravel 13 skills", async () => {
    const tools = createRulecraftLangChainTools();

    const detectTool = findTool(tools, "detect_project_stack");
    const detected = JSON.parse(String(await detectTool.invoke({ projectPath: tmpProjectDir })));
    expect(detected.detectedStacks).toEqual(
      expect.arrayContaining(["php", "laravel", "laravel-13", "pest"])
    );

    const resolveTool = findTool(tools, "resolve_task_context");
    const resolved = String(
      await resolveTool.invoke({
        task: "Build secure Laravel 13 API with testing and debugging",
        projectPath: tmpProjectDir,
        compact: true,
      })
    );
    const parsedResolved = JSON.parse(resolved) as {
      detectedStacks: string[];
      matches: Array<{ key: string }>;
    };
    expect(parsedResolved.detectedStacks).toContain("laravel-13");
    const matchedKeys = parsedResolved.matches.map((m) => m.key);
    expect(matchedKeys).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^skills\/laravel-13-/),
      ])
    );

    const searchTool = findTool(tools, "search_standards");
    const hits = JSON.parse(String(await searchTool.invoke({ query: "PreventRequestForgery" }))) as Array<{
      slug: string;
    }>;
    expect(hits.map((h) => h.slug)).toContain("laravel-13-security-hardening");

    const validateTool = findTool(tools, "skills_validate");
    const validRes = JSON.parse(
      String(
        await validateTool.invoke({
          markdown:
            "---\ntitle: Sample Skill\ndescription: A clean test skill\nversion: 1.0.0\n---\n- Follow clean and reusable coding practices always.\n",
        })
      )
    );
    expect(validRes.valid).toBe(true);
    expect(validRes.riskLevel).toBe("low");

    const analyzeTool = findTool(tools, "task_analyze");
    const analysis = JSON.parse(
      String(await analyzeTool.invoke({ task: "Fix security auth bug in API endpoint" }))
    );
    expect(analysis.riskFlags).toEqual(expect.arrayContaining(["auth-boundary", "api-contract"]));
  });

  it("returns clean error messages for invalid paths and missing entries", async () => {
    const tools = createRulecraftLangChainTools({ groups: ["core"] });
    const detectTool = findTool(tools, "detect_project_stack");
    const badDir = String(
      await detectTool.invoke({ projectPath: path.join(tmpProjectDir, "missing") })
    );
    expect(badDir).toMatch(/^Error:/);

    const getTool = findTool(tools, "get_standard");
    const missing = String(
      await getTool.invoke({ category: "skills", slug: "does-not-exist" })
    );
    expect(missing).toMatch(/^Error: Standard not found/);
  });

  it("supports opt-in write tools against an isolated temp data directory", async () => {
    const tmpDataDir = await fs.mkdtemp(path.join(os.tmpdir(), "rulecraft-lc-write-"));
    process.env.RULECRAFT_DATA_DIR = tmpDataDir;

    try {
      const tools = createRulecraftLangChainTools({
        groups: ["write"],
        allowWrite: true,
      });

      const createTool = findTool(tools, "skills_create");
      const created = JSON.parse(
        String(
          await createTool.invoke({
            category: "skills",
            slug: "lc-temp-skill",
            title: "LangChain Temp Skill",
            description: "Temporary test skill",
            content: "- Follow clean, minimal, reusable code conventions strictly.",
          })
        )
      );
      expect(created.slug).toBe("lc-temp-skill");

      const disableTool = findTool(tools, "skills_disable");
      const disabled = JSON.parse(
        String(await disableTool.invoke({ category: "skills", slug: "lc-temp-skill" }))
      );
      expect(disabled.enabled).toBe(false);

      const deleteTool = findTool(tools, "skills_delete");
      const deleted = JSON.parse(
        String(await deleteTool.invoke({ category: "skills", slug: "lc-temp-skill" }))
      );
      expect(deleted.deleted).toBe(true);
    } finally {
      await fs.rm(tmpDataDir, { recursive: true, force: true });
    }
  });
});
