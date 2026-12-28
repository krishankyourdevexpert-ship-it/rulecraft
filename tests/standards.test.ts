import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  deleteEntry,
  getEntry,
  listEntries,
  resolveTaskContext,
  searchEntries,
  upsertEntry,
} from "../src/lib/standards";

describe("Rulecraft Standards Engine", () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "rulecraft-test-"));
    process.env.RULECRAFT_DATA_DIR = tmpDir;
  });

  afterEach(async () => {
    delete process.env.RULECRAFT_DATA_DIR;
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("creates, reads, updates, lists, and deletes entries", async () => {
    const created = await upsertEntry({
      category: "skills",
      slug: "api-validation",
      title: "API Validation",
      description: "Validate all inputs with zod",
      tags: ["api", "zod"],
      appliesTo: ["nextjs"],
      priority: "high",
      enabled: true,
      alwaysOn: false,
      content: "- Always validate request payloads.",
    });

    expect(created.slug).toBe("api-validation");

    const fetched = await getEntry("skills", "api-validation");
    expect(fetched?.title).toBe("API Validation");
    expect(fetched?.tags).toEqual(["api", "zod"]);

    const list = await listEntries({ category: "skills" });
    expect(list).toHaveLength(1);

    const deleted = await deleteEntry("skills", "api-validation");
    expect(deleted).toBe(true);
    expect(await getEntry("skills", "api-validation")).toBeNull();
  });

  it("rejects invalid categories and path traversal slugs", async () => {
    await expect(
      // @ts-expect-error testing invalid category
      getEntry("invalid-cat", "test")
    ).rejects.toThrow(/Invalid category/);

    await expect(getEntry("skills", "../secret")).rejects.toThrow(/Invalid slug/);
  });

  it("resolves task context with alwaysOn and keyword-matched rules, excluding disabled ones", async () => {
    await upsertEntry({
      category: "hooks",
      slug: "always-check",
      title: "Always Check Hook",
      description: "Runs on every task",
      tags: ["hooks"],
      priority: "critical",
      enabled: true,
      alwaysOn: true,
      content: "- Check lint before finishing.",
    });

    await upsertEntry({
      category: "design",
      slug: "tailwind-tokens",
      title: "Tailwind Design Tokens",
      description: "Use semantic tokens",
      tags: ["tailwind", "ui"],
      appliesTo: ["nextjs"],
      priority: "high",
      enabled: true,
      alwaysOn: false,
      content: "- Reuse semantic color tokens.",
    });

    await upsertEntry({
      category: "qa",
      slug: "disabled-rule",
      title: "Disabled QA Rule",
      description: "Should not appear",
      tags: ["tailwind"],
      priority: "critical",
      enabled: false,
      alwaysOn: true,
      content: "- Disabled.",
    });

    const ctx = await resolveTaskContext({
      task: "Build a Tailwind UI card",
      stack: "nextjs",
    });

    expect(ctx.byCategory.hooks).toHaveLength(1);
    expect(ctx.byCategory.design).toHaveLength(1);
    expect(ctx.byCategory.qa).toHaveLength(0);
    expect(ctx.summaryMarkdown).toContain("Always Check Hook");
    expect(ctx.summaryMarkdown).toContain("Tailwind Design Tokens");
    expect(ctx.summaryMarkdown).not.toContain("Disabled QA Rule");
  });

  it("searches across title, tags, and content", async () => {
    await upsertEntry({
      category: "industry-standards",
      slug: "owasp-auth",
      title: "OWASP Auth",
      description: "Protect endpoints",
      tags: ["security"],
      content: "- Enforce RBAC on every route.",
    });

    const matches = await searchEntries("RBAC");
    expect(matches).toHaveLength(1);
    expect(matches[0].slug).toBe("owasp-auth");
  });
});
