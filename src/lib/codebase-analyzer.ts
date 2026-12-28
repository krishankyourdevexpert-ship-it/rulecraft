import fs from "node:fs/promises";
import path from "node:path";
import { detectProjectContext } from "./project-detector";
import { type CodebaseAnalysis, type ProjectConventions } from "./types";

const REUSABLE_DIR_CANDIDATES = [
  "src/lib",
  "src/utils",
  "src/helpers",
  "src/services",
  "src/components",
  "src/hooks",
  "lib",
  "utils",
  "app/Services",
  "app/Actions",
  "app/Helpers",
] as const;

const LINTER_CANDIDATES = [
  "eslint.config.mjs",
  "eslint.config.js",
  "eslint.config.ts",
  ".eslintrc.json",
  ".eslintrc.js",
  "biome.json",
  "phpstan.neon",
] as const;

const FORMATTER_CANDIDATES = [
  ".prettierrc",
  ".prettierrc.json",
  "prettier.config.mjs",
  "biome.json",
  "pint.json",
] as const;

const STYLING_CANDIDATES = [
  "tailwind.config.ts",
  "tailwind.config.js",
  "postcss.config.mjs",
  "src/app/globals.css",
  "app/globals.css",
] as const;

async function fileExists(fullPath: string): Promise<boolean> {
  try {
    await fs.access(fullPath);
    return true;
  } catch {
    return false;
  }
}

async function listMatchingFiles(
  projectPath: string,
  candidates: readonly string[]
): Promise<string[]> {
  const found: string[] = [];
  for (const rel of candidates) {
    if (await fileExists(path.join(/*turbopackIgnore: true*/ projectPath, rel))) {
      found.push(rel);
    }
  }
  return found;
}

/**
 * Strictly read-only inspection of a project's top-level layout, npm scripts,
 * and reusable helper/service/component directories.
 */
export async function analyzeCodebase(rawProjectPath: string): Promise<CodebaseAnalysis> {
  const detected = await detectProjectContext(rawProjectPath);
  const projectPath = detected.projectPath;

  const topEntries = await fs
    .readdir(projectPath, { withFileTypes: true })
    .then((items) =>
      items
        .filter((item) => !item.name.startsWith(".") && item.name !== "node_modules")
        .map((item) => (item.isDirectory() ? `${item.name}/` : item.name))
        .slice(0, 40)
    )
    .catch(() => [] as string[]);

  const reusableDirectories: string[] = [];
  const reusableFilesSample: string[] = [];

  for (const relDir of REUSABLE_DIR_CANDIDATES) {
    const absDir = path.join(/*turbopackIgnore: true*/ projectPath, relDir);
    const items = await fs.readdir(absDir, { withFileTypes: true }).catch(() => null);
    if (!items) continue;
    reusableDirectories.push(relDir);
    for (const item of items) {
      if (reusableFilesSample.length >= 30) break;
      if (item.isFile()) {
        reusableFilesSample.push(`${relDir}/${item.name}`);
      }
    }
  }

  let scripts: Record<string, string> = {};
  const pkgRaw = await fs
    .readFile(path.join(/*turbopackIgnore: true*/ projectPath, "package.json"), "utf8")
    .catch(() => null);
  if (pkgRaw) {
    try {
      const pkg = JSON.parse(pkgRaw) as { scripts?: Record<string, string> };
      scripts = pkg.scripts ?? {};
    } catch {
      scripts = {};
    }
  }

  return {
    projectPath,
    detectedStacks: detected.detectedStacks,
    topLevelEntries: topEntries,
    reusableDirectories,
    reusableFilesSample,
    scripts,
    hasAgentsMd: detected.hasAgentsMd,
    hasLocalDocs: detected.hasLocalDocs,
  };
}

/**
 * Strictly read-only detection of TypeScript, linter, formatter, test, and styling conventions.
 */
export async function detectConventions(rawProjectPath: string): Promise<ProjectConventions> {
  const detected = await detectProjectContext(rawProjectPath);
  const projectPath = detected.projectPath;
  const notes: string[] = [];

  let typescriptStrict: boolean | null = null;
  const pathAliases: string[] = [];

  const tsconfigRaw = await fs
    .readFile(path.join(/*turbopackIgnore: true*/ projectPath, "tsconfig.json"), "utf8")
    .catch(() => null);
  if (tsconfigRaw) {
    try {
      const tsconfig = JSON.parse(tsconfigRaw) as {
        compilerOptions?: { strict?: boolean; paths?: Record<string, string[]> };
      };
      typescriptStrict = typeof tsconfig.compilerOptions?.strict === "boolean"
        ? tsconfig.compilerOptions.strict
        : null;
      if (tsconfig.compilerOptions?.paths) {
        pathAliases.push(...Object.keys(tsconfig.compilerOptions.paths));
      }
      if (typescriptStrict === true) {
        notes.push("TypeScript strict mode is enabled — keep types explicit and avoid `any`.");
      }
    } catch {
      notes.push("tsconfig.json exists but could not be parsed cleanly (may contain comments).");
    }
  }

  const linterConfigs = await listMatchingFiles(projectPath, LINTER_CANDIDATES);
  const formatterConfigs = await listMatchingFiles(projectPath, FORMATTER_CANDIDATES);
  const stylingConfigs = await listMatchingFiles(projectPath, STYLING_CANDIDATES);

  const testFrameworks = detected.detectedStacks.filter((stack) =>
    ["vitest", "jest", "playwright", "phpunit", "pest", "pytest"].includes(stack)
  );

  if (detected.hasAgentsMd) {
    notes.push("Project defines root AGENTS.md — read and follow repo-specific rules first.");
  }

  return {
    projectPath,
    typescriptStrict,
    pathAliases,
    linterConfigs,
    formatterConfigs,
    testFrameworks,
    stylingConfigs,
    notes,
  };
}
