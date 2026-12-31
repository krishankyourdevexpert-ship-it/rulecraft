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
import { detectDuplicateSkills, validateSkillMarkdown } from "../src/lib/skill-validator";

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

  it("validates all bundled Laravel 13 skills with low risk and zero exact duplicates", async () => {
    const repoDataDir = path.resolve(process.cwd(), "data");
    process.env.RULECRAFT_DATA_DIR = repoDataDir;

    const expectedSlugs = [
      "laravel-13-features-and-attributes",
      "laravel-13-folder-structure",
      "laravel-13-testing-and-qa",
      "laravel-13-security-hardening",
      "laravel-13-debugging-and-diagnostics",
    ];

    for (const slug of expectedSlugs) {
      const raw = await fs.readFile(path.join(repoDataDir, "skills", `${slug}.md`), "utf8");
      const validation = validateSkillMarkdown(raw, { defaultCategory: "skills" });
      expect(validation.valid, `${slug}: ${validation.issues.map((i) => i.message).join("; ")}`).toBe(true);
      expect(validation.riskLevel, slug).toBe("low");
      expect(validation.normalized?.appliesTo).toContain("laravel-13");
    }

    const allEntries = await listEntries();
    const exactDupes = detectDuplicateSkills(allEntries).filter(
      (d) => d.reason === "exact-slug" || d.reason === "exact-title"
    );
    expect(exactDupes).toEqual([]);
  });

  it("validates enhanced design standards and ui-ux-designer role with low risk", async () => {
    const repoDataDir = path.resolve(process.cwd(), "data");
    process.env.RULECRAFT_DATA_DIR = repoDataDir;

    const checks: Array<{ category: "design" | "roles"; slug: string }> = [
      { category: "design", slug: "anti-slop-and-design-direction" },
      { category: "design", slug: "dtcg-tokens-and-design-qa-gates" },
      { category: "roles", slug: "ui-ux-designer" },
    ];

    for (const { category, slug } of checks) {
      const raw = await fs.readFile(path.join(repoDataDir, category, `${slug}.md`), "utf8");
      const validation = validateSkillMarkdown(raw, { defaultCategory: category });
      expect(validation.valid, `${category}/${slug}: ${validation.issues.map((i) => i.message).join("; ")}`).toBe(true);
      expect(validation.riskLevel, `${category}/${slug}`).toBe("low");
    }

    const ctx = await resolveTaskContext({
      task: "Design a typography palette with DTCG tokens and anti-slop motion QA gates",
      stack: "nextjs",
      role: "ui-ux-designer",
    });

    const designSlugs = ctx.byCategory.design.map((e) => e.slug);
    expect(designSlugs).toContain("anti-slop-and-design-direction");
    expect(designSlugs).toContain("dtcg-tokens-and-design-qa-gates");
    expect(ctx.byCategory.roles.map((e) => e.slug)).toContain("ui-ux-designer");
  });

  it("validates curated agent-skills playbooks with low risk and zero exact duplicates", async () => {
    const repoDataDir = path.resolve(process.cwd(), "data");
    process.env.RULECRAFT_DATA_DIR = repoDataDir;

    const curatedSlugs = [
      "ui-critique-and-polish",
      "minimal-change-and-yagni",
      "humanized-ux-and-docs-copy",
    ];

    for (const slug of curatedSlugs) {
      const raw = await fs.readFile(path.join(repoDataDir, "skills", `${slug}.md`), "utf8");
      const validation = validateSkillMarkdown(raw, { defaultCategory: "skills" });
      expect(validation.valid, `${slug}: ${validation.issues.map((i) => i.message).join("; ")}`).toBe(true);
      expect(validation.riskLevel, slug).toBe("low");
    }

    const allEntries = await listEntries();
    const exactDupes = detectDuplicateSkills(allEntries).filter(
      (d) => d.reason === "exact-slug" || d.reason === "exact-title"
    );
    expect(exactDupes).toEqual([]);
  });
});
