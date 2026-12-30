import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { detectProjectContext } from "../src/lib/project-detector";

describe("detectProjectContext", () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "rulecraft-detect-"));
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("detects Node/Next.js/React/Tailwind/Vitest stacks, versions, and AGENTS.md", async () => {
    await fs.writeFile(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        dependencies: {
          next: "16.5.2",
          react: "19.3.1",
          zod: "^4.6.7",
        },
        devDependencies: {
          tailwindcss: "4.3.3",
          typescript: "^5",
          vitest: "^4.1.12",
        },
      }),
      "utf8"
    );
    await fs.writeFile(path.join(tmpDir, "AGENTS.md"), "# Agent Rules\n- Keep diffs small.\n", "utf8");

    const ctx = await detectProjectContext(tmpDir);
    expect(ctx.detectedStacks).toEqual(
      expect.arrayContaining(["nextjs", "react", "zod", "tailwind", "typescript", "vitest", "web"])
    );
    expect(ctx.keyPackages).toEqual(
      expect.arrayContaining([
        { name: "next", version: "16.5.2" },
        { name: "react", version: "19.3.1" },
      ])
    );
    expect(ctx.hasAgentsMd).toBe(true);
    expect(ctx.agentsMdPreview).toContain("Keep diffs small.");
    expect(ctx.hasLocalDocs).toContain("AGENTS.md");
  });

  it("detects Laravel/PHP from composer.json", async () => {
    await fs.writeFile(
      path.join(tmpDir, "composer.json"),
      JSON.stringify({
        require: {
          php: "^8.3",
          "laravel/framework": "^12.0",
        },
        "require-dev": {
          "phpunit/phpunit": "^11.0",
        },
      }),
      "utf8"
    );

    const ctx = await detectProjectContext(tmpDir);
    expect(ctx.detectedStacks).toEqual(expect.arrayContaining(["php", "laravel", "phpunit"]));
    expect(ctx.detectedStacks).not.toContain("laravel-13");
    expect(ctx.keyPackages).toEqual(
      expect.arrayContaining([
        { name: "php", version: "^8.3" },
        { name: "laravel/framework", version: "^12.0" },
      ])
    );
  });

  it("detects laravel-13 stack tag when composer.json specifies Laravel 13", async () => {
    await fs.writeFile(
      path.join(tmpDir, "composer.json"),
      JSON.stringify({
        require: {
          php: "^8.3",
          "laravel/framework": "^13.0",
        },
        "require-dev": {
          "pestphp/pest": "^3.0",
        },
      }),
      "utf8"
    );

    const ctx = await detectProjectContext(tmpDir);
    expect(ctx.detectedStacks).toEqual(
      expect.arrayContaining(["php", "laravel", "laravel-13", "pest"])
    );
  });

  it("does not misclassify Laravel 12.13 minor version as laravel-13", async () => {
    await fs.writeFile(
      path.join(tmpDir, "composer.json"),
      JSON.stringify({
        require: {
          php: "^8.3",
          "laravel/framework": "12.13.0",
        },
      }),
      "utf8"
    );

    const ctx = await detectProjectContext(tmpDir);
    expect(ctx.detectedStacks).toEqual(expect.arrayContaining(["php", "laravel"]));
    expect(ctx.detectedStacks).not.toContain("laravel-13");
  });

  it("detects Python/FastAPI and handles malformed JSON gracefully", async () => {
    await fs.writeFile(path.join(tmpDir, "package.json"), "{ invalid json", "utf8");
    await fs.writeFile(path.join(tmpDir, "requirements.txt"), "fastapi==0.115.0\npytest>=8.0\n", "utf8");

    const ctx = await detectProjectContext(tmpDir);
    expect(ctx.detectedStacks).toEqual(expect.arrayContaining(["python", "fastapi", "pytest"]));
  });

  it("throws a clear error when project directory does not exist", async () => {
    const missing = path.join(tmpDir, "does-not-exist");
    await expect(detectProjectContext(missing)).rejects.toThrow(/not found or inaccessible/i);
  });
});
