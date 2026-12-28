import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { analyzeCodebase, detectConventions } from "../src/lib/codebase-analyzer";

describe("codebase-analyzer", () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "rulecraft-analyze-"));
    await fs.mkdir(path.join(tmpDir, "src", "lib"), { recursive: true });
    await fs.writeFile(path.join(tmpDir, "src", "lib", "helpers.ts"), "export const x = 1;\n", "utf8");
    await fs.writeFile(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        scripts: { dev: "next dev", test: "vitest run", lint: "eslint" },
        dependencies: { next: "16.5.2", react: "19.3.1" },
        devDependencies: { vitest: "^4.1.12", typescript: "^5" },
      }),
      "utf8"
    );
    await fs.writeFile(
      path.join(tmpDir, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: { strict: true, paths: { "@/*": ["./src/*"] } },
      }),
      "utf8"
    );
    await fs.writeFile(path.join(tmpDir, "eslint.config.mjs"), "export default [];\n", "utf8");
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("analyzes structure, scripts, and reusable directories", async () => {
    const analysis = await analyzeCodebase(tmpDir);
    expect(analysis.detectedStacks).toEqual(expect.arrayContaining(["nextjs", "react", "vitest"]));
    expect(analysis.reusableDirectories).toContain("src/lib");
    expect(analysis.reusableFilesSample).toContain("src/lib/helpers.ts");
    expect(analysis.scripts.test).toBe("vitest run");
  });

  it("detects TypeScript strict mode, aliases, linters, and test frameworks", async () => {
    const conventions = await detectConventions(tmpDir);
    expect(conventions.typescriptStrict).toBe(true);
    expect(conventions.pathAliases).toContain("@/*");
    expect(conventions.linterConfigs).toContain("eslint.config.mjs");
    expect(conventions.testFrameworks).toContain("vitest");
  });
});
