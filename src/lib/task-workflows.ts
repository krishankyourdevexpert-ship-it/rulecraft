import { analyzeCodebase } from "./codebase-analyzer";
import { getEntry, resolveTaskContext } from "./standards";
import { type TaskAnalysisResult, type TaskIntent } from "./types";

const INTENT_RULES: Array<{
  intent: TaskIntent;
  role: string;
  phase: string;
  keywords: RegExp;
}> = [
  {
    intent: "bugfix",
    role: "senior-engineer",
    phase: "implement",
    keywords: /\b(bug|fix|error|crash|broken|issue|debug|fail|regression)\b/i,
  },
  {
    intent: "qa",
    role: "qa-engineer",
    phase: "qa",
    keywords: /\b(qa|test|testing|verify|edge case|regression|playwright|phpunit|vitest|bdd)\b/i,
  },
  {
    intent: "design",
    role: "ui-ux-designer",
    phase: "design",
    keywords: /\b(ui|ux|design|theme|layout|css|tailwind|glass|dark|light|wcag|a11y|responsive|typography|color|palette|motion|animation|slop|tokens?|contrast|spacing|figma)\b/i,
  },
  {
    intent: "security",
    role: "senior-engineer",
    phase: "review",
    keywords: /\b(security|auth|oauth|rbac|xss|csrf|sql injection|owasp|audit|permission)\b/i,
  },
  {
    intent: "optimization",
    role: "senior-engineer",
    phase: "implement",
    keywords: /\b(optimi[sz]e|performance|speed|slow|lcp|cache|bundle|memory|query)\b/i,
  },
  {
    intent: "refactor",
    role: "senior-engineer",
    phase: "implement",
    keywords: /\b(refactor|clean|dry|duplicate|dead code|simplify|extract)\b/i,
  },
  {
    intent: "docs",
    role: "senior-engineer",
    phase: "plan",
    keywords: /\b(doc|docs|readme|guide|document|spec|api doc)\b/i,
  },
];

export function analyzeTask(task: string): TaskAnalysisResult {
  const lowered = task.toLowerCase();
  const riskFlags: string[] = [];

  if (/\b(auth|login|token|password|permission|role|admin)\b/i.test(lowered)) {
    riskFlags.push("auth-boundary");
  }
  if (/\b(delete|drop|migration|schema|payment|billing|database)\b/i.test(lowered)) {
    riskFlags.push("data-integrity");
  }
  if (/\b(api|endpoint|webhook|contract|mobile)\b/i.test(lowered)) {
    riskFlags.push("api-contract");
  }

  let intent: TaskIntent = "feature";
  let recommendedRole = "fullstack-developer";
  let recommendedPhase = "plan";

  for (const rule of INTENT_RULES) {
    if (rule.keywords.test(lowered)) {
      intent = rule.intent;
      recommendedRole = rule.role;
      recommendedPhase = rule.phase;
      break;
    }
  }

  const keywords = lowered
    .split(/[^a-z0-9+#.-]+/)
    .filter((token) => token.length >= 3)
    .slice(0, 12);

  return {
    task,
    intent,
    recommendedRole,
    recommendedPhase,
    riskFlags,
    keywords,
  };
}

export async function buildTaskPlan(params: {
  task: string;
  projectPath?: string;
  stack?: string;
}): Promise<string> {
  const analysis = analyzeTask(params.task);
  const analysisCtx = params.projectPath
    ? await analyzeCodebase(params.projectPath)
    : undefined;
  const combinedStack = [params.stack, analysisCtx?.detectedStacks.join(", ")]
    .filter(Boolean)
    .join(", ");

  const resolved = await resolveTaskContext({
    task: params.task,
    stack: combinedStack || undefined,
    phase: "plan",
    role: analysis.recommendedRole,
  });

  const lines = [
    `# Implementation Plan Pack`,
    `- **Task**: ${params.task}`,
    `- **Intent**: \`${analysis.intent}\``,
    `- **Recommended Role**: \`${analysis.recommendedRole}\``,
    `- **Risk Flags**: ${analysis.riskFlags.length > 0 ? analysis.riskFlags.join(", ") : "none"}`,
  ];

  if (analysisCtx) {
    lines.push(
      `- **Detected Stack**: ${analysisCtx.detectedStacks.join(", ") || "none"}`,
      `- **Reusable Directories**: ${analysisCtx.reusableDirectories.join(", ") || "none detected"}`
    );
  }

  lines.push("", resolved.summaryMarkdown);
  return lines.join("\n").trim();
}

export async function buildSpecializedWorkflowPack(params: {
  mode: "review" | "optimize" | "qa";
  task: string;
  stack?: string;
}): Promise<string> {
  const config =
    params.mode === "review"
      ? {
          title: "Code Review Pack",
          role: "senior-engineer",
          phase: "review",
          extraEntries: [
            ["skills", "code-review-checklist"],
            ["skills", "security-review"],
          ] as const,
        }
      : params.mode === "optimize"
        ? {
            title: "Code Optimization Pack",
            role: "senior-engineer",
            phase: "implement",
            extraEntries: [
              ["skills", "core-web-vitals-performance"],
              ["development", "refactoring-and-hygiene"],
              ["development", "clean-code-dry"],
            ] as const,
          }
        : {
            title: "Manual & Automated QA Test Cases Pack",
            role: "qa-engineer",
            phase: "qa",
            extraEntries: [
              ["qa", "shift-left-bdd-planning"],
              ["qa", "seven-dimension-qa"],
              ["qa", "qa-scenario-and-regression"],
            ] as const,
          };

  const analysis = analyzeTask(params.task);
  const resolved = await resolveTaskContext({
    task: params.task,
    stack: params.stack,
    phase: config.phase,
    role: config.role,
  });

  const sections: string[] = [
    `# ${config.title}`,
    `- **Task**: ${params.task}`,
    `- **Risk Flags**: ${analysis.riskFlags.length > 0 ? analysis.riskFlags.join(", ") : "none"}`,
    "",
  ];

  for (const [cat, slug] of config.extraEntries) {
    const entry = await getEntry(cat, slug);
    if (!entry) continue;
    sections.push(`## ${entry.title} (\`${entry.category}/${entry.slug}\`)`, entry.content, "");
  }

  sections.push(resolved.summaryMarkdown);
  return sections.join("\n").trim();
}
