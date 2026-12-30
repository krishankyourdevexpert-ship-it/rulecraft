import fs from "node:fs/promises";
import path from "node:path";

export interface DetectedPackage {
  name: string;
  version: string;
}

export interface DetectedProjectContext {
  projectPath: string;
  detectedStacks: string[];
  detectedStackSummary: string;
  keyPackages: DetectedPackage[];
  hasAgentsMd: boolean;
  agentsMdPreview?: string;
  hasLocalDocs: string[];
}

const JS_STACK_MAP: Record<string, string> = {
  next: "nextjs",
  react: "react",
  vue: "vue",
  nuxt: "nuxt",
  "@angular/core": "angular",
  svelte: "svelte",
  express: "express",
  "@nestjs/core": "nestjs",
  tailwindcss: "tailwind",
  typescript: "typescript",
  prisma: "prisma",
  "drizzle-orm": "drizzle",
  vitest: "vitest",
  jest: "jest",
  "@playwright/test": "playwright",
  zod: "zod",
  "@modelcontextprotocol/sdk": "mcp",
  "@langchain/core": "langchain",
  "@langchain/langgraph": "langgraph",
};

const PHP_STACK_MAP: Record<string, string> = {
  "laravel/framework": "laravel",
  "phpunit/phpunit": "phpunit",
  "pestphp/pest": "pest",
  "livewire/livewire": "livewire",
  "filament/filament": "filament",
};

const PYTHON_STACK_KEYWORDS: Array<[RegExp, string]> = [
  [/\bfastapi\b/i, "fastapi"],
  [/\bdjango\b/i, "django"],
  [/\bflask\b/i, "flask"],
  [/\bpytest\b/i, "pytest"],
  [/\bpydantic\b/i, "pydantic"],
];

async function readTextIfExists(filePath: string): Promise<string | null> {
  try {
    return await fs.readFile(filePath, "utf8");
  } catch {
    return null;
  }
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

function addUnique(target: Set<string>, value: string): void {
  target.add(value.toLowerCase());
}

function addPackageUnique(
  packages: Map<string, string>,
  name: string,
  version: unknown
): void {
  if (typeof version === "string" && version.trim()) {
    packages.set(name, version.trim());
  }
}

/**
 * Strictly read-only inspection of a target project directory to detect
 * stacks, declared dependency versions, and local documentation files.
 */
export async function detectProjectContext(
  rawProjectPath: string
): Promise<DetectedProjectContext> {
  const projectPath = path.resolve(rawProjectPath);
  const stat = await fs.stat(projectPath).catch(() => null);
  if (!stat || !stat.isDirectory()) {
    throw new Error(`Project directory not found or inaccessible: "${projectPath}"`);
  }

  const stacks = new Set<string>();
  const packages = new Map<string, string>();
  const hasLocalDocs: string[] = [];

  // 1. Node / TypeScript / JS manifest
  const packageJsonRaw = await readTextIfExists(path.join(projectPath, "package.json"));
  if (packageJsonRaw) {
    try {
      const pkg = JSON.parse(packageJsonRaw) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const allDeps: Record<string, string> = {
        ...(pkg.dependencies ?? {}),
        ...(pkg.devDependencies ?? {}),
      };

      for (const [depName, stackTag] of Object.entries(JS_STACK_MAP)) {
        if (depName in allDeps) {
          addUnique(stacks, stackTag);
          addPackageUnique(packages, depName, allDeps[depName]);
        }
      }

      if (stacks.has("nextjs") || stacks.has("react") || stacks.has("vue") || stacks.has("svelte") || stacks.has("angular")) {
        addUnique(stacks, "web");
      }
    } catch {
      // Ignore malformed package.json and continue checking other manifests
    }
  }

  // 2. PHP / Laravel manifest
  const composerJsonRaw = await readTextIfExists(path.join(projectPath, "composer.json"));
  if (composerJsonRaw) {
    addUnique(stacks, "php");
    try {
      const composer = JSON.parse(composerJsonRaw) as {
        require?: Record<string, string>;
        "require-dev"?: Record<string, string>;
      };
      const allDeps: Record<string, string> = {
        ...(composer.require ?? {}),
        ...(composer["require-dev"] ?? {}),
      };

      if (allDeps.php) {
        addPackageUnique(packages, "php", allDeps.php);
      }

      for (const [depName, stackTag] of Object.entries(PHP_STACK_MAP)) {
        if (depName in allDeps) {
          addUnique(stacks, stackTag);
          addPackageUnique(packages, depName, allDeps[depName]);
        }
      }

      const laravelVersion = allDeps["laravel/framework"];
      if (typeof laravelVersion === "string" && /(?:^|[^\d.])13(?:\.|\*|$)/.test(laravelVersion.trim())) {
        addUnique(stacks, "laravel-13");
      }
    } catch {
      // Ignore malformed composer.json
    }
  }

  // 3. Python manifests
  const pyprojectRaw = await readTextIfExists(path.join(projectPath, "pyproject.toml"));
  const requirementsRaw = await readTextIfExists(path.join(projectPath, "requirements.txt"));
  if (pyprojectRaw || requirementsRaw) {
    addUnique(stacks, "python");
    const combined = `${pyprojectRaw ?? ""}\n${requirementsRaw ?? ""}`;
    for (const [pattern, stackTag] of PYTHON_STACK_KEYWORDS) {
      if (pattern.test(combined)) {
        addUnique(stacks, stackTag);
      }
    }
  }

  // 4. Go / Rust manifests
  if (await exists(path.join(projectPath, "go.mod"))) {
    addUnique(stacks, "go");
  }
  if (await exists(path.join(projectPath, "Cargo.toml"))) {
    addUnique(stacks, "rust");
  }

  // 5. Local documentation files
  const docCandidates = [
    "AGENTS.md",
    "CLAUDE.md",
    "README.md",
    path.join("node_modules", "next", "dist", "docs"),
  ];

  let hasAgentsMd = false;
  let agentsMdPreview: string | undefined;

  for (const relDoc of docCandidates) {
    const fullDoc = path.join(/*turbopackIgnore: true*/ projectPath, relDoc);
    if (await exists(fullDoc)) {
      hasLocalDocs.push(relDoc.replace(/\\/g, "/"));
      if (relDoc === "AGENTS.md") {
        hasAgentsMd = true;
        const agentsContent = await readTextIfExists(fullDoc);
        if (agentsContent) {
          agentsMdPreview = agentsContent.split(/\r?\n/).slice(0, 80).join("\n").trim();
        }
      }
    }
  }

  const detectedStacks = Array.from(stacks);
  const keyPackages: DetectedPackage[] = Array.from(packages.entries()).map(([name, version]) => ({
    name,
    version,
  }));

  return {
    projectPath,
    detectedStacks,
    detectedStackSummary: detectedStacks.join(", "),
    keyPackages,
    hasAgentsMd,
    agentsMdPreview,
    hasLocalDocs,
  };
}
