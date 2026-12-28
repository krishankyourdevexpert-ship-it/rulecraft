export const CATEGORIES = [
  "skills",
  "roles",
  "hooks",
  "workflows",
  "design",
  "development",
  "industry-standards",
  "qa",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const PRIORITIES = ["critical", "high", "normal"] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface CategoryMeta {
  id: Category;
  label: string;
  description: string;
  accent: string;
}

export const CATEGORY_META: Record<Category, CategoryMeta> = {
  skills: {
    id: "skills",
    label: "Skills",
    description: "Reusable technical capabilities, stack playbooks, and domain know-how.",
    accent: "indigo",
  },
  roles: {
    id: "roles",
    label: "Roles",
    description: "AI agent personas, responsibilities, and decision boundaries.",
    accent: "violet",
  },
  hooks: {
    id: "hooks",
    label: "Hooks",
    description: "Pre-task, post-edit, and pre-commit lifecycle checks and triggers.",
    accent: "amber",
  },
  workflows: {
    id: "workflows",
    label: "Workflows",
    description: "Step-by-step execution pipelines for features, bug fixes, and refactors.",
    accent: "cyan",
  },
  design: {
    id: "design",
    label: "Design",
    description: "Design system tokens, UI states, and WCAG 2.1/2.2 accessibility rules.",
    accent: "pink",
  },
  development: {
    id: "development",
    label: "Development",
    description: "Clean code, DRY reuse, type safety, and modular architecture rules.",
    accent: "emerald",
  },
  "industry-standards": {
    id: "industry-standards",
    label: "Industry Standards",
    description: "OWASP Top 10 security, REST/API contracts, and 12-Factor practices.",
    accent: "orange",
  },
  qa: {
    id: "qa",
    label: "QA",
    description: "Test pyramid, negative/edge-case scenarios, E2E checks, and sign-off.",
    accent: "rose",
  },
};

export interface StandardEntry {
  category: Category;
  slug: string;
  title: string;
  description: string;
  tags: string[];
  appliesTo: string[];
  priority: Priority;
  enabled: boolean;
  alwaysOn: boolean;
  updatedAt: string;
  version?: string;
  sourceType?: "local" | "github";
  sourceRepo?: string;
  sourcePath?: string;
  sourceCommit?: string;
  sourceUrl?: string;
  content: string;
}

export interface UpsertEntryInput {
  category: Category;
  slug: string;
  title: string;
  description: string;
  tags?: string[];
  appliesTo?: string[];
  priority?: Priority;
  enabled?: boolean;
  alwaysOn?: boolean;
  version?: string;
  sourceType?: "local" | "github";
  sourceRepo?: string;
  sourcePath?: string;
  sourceCommit?: string;
  sourceUrl?: string;
  content: string;
}

export interface TaskContextQuery {
  task: string;
  stack?: string;
  phase?: string;
  role?: string;
}

export interface ScoredEntry extends StandardEntry {
  score: number;
  matchReasons: string[];
}

export interface TaskContextResult {
  query: TaskContextQuery;
  totalMatched: number;
  byCategory: Record<Category, ScoredEntry[]>;
  summaryMarkdown: string;
}

export interface SkillValidationIssue {
  severity: "error" | "warning";
  code: string;
  message: string;
}

export interface SkillValidationResult {
  valid: boolean;
  riskLevel: "low" | "medium" | "high";
  issues: SkillValidationIssue[];
  detectedFormat: "rulecraft" | "skill-md" | "unknown";
  normalized?: UpsertEntryInput;
}

export interface DuplicateMatch {
  existingKey: string;
  existingTitle: string;
  candidateKey: string;
  candidateTitle: string;
  similarity: number;
  reason: "exact-slug" | "exact-title" | "high-similarity";
}

export interface GitHubSkillCandidate {
  repo: string;
  path: string;
  name: string;
  sha: string;
  htmlUrl: string;
  downloadUrl: string | null;
}

export interface GitHubUpdateStatus {
  key: string;
  title: string;
  sourceRepo: string;
  sourcePath: string;
  currentCommit: string;
  latestCommit: string | null;
  status: "up-to-date" | "update-available" | "check-failed";
  error?: string;
}

export interface CodebaseAnalysis {
  projectPath: string;
  detectedStacks: string[];
  topLevelEntries: string[];
  reusableDirectories: string[];
  reusableFilesSample: string[];
  scripts: Record<string, string>;
  hasAgentsMd: boolean;
  hasLocalDocs: string[];
}

export interface ProjectConventions {
  projectPath: string;
  typescriptStrict: boolean | null;
  pathAliases: string[];
  linterConfigs: string[];
  formatterConfigs: string[];
  testFrameworks: string[];
  stylingConfigs: string[];
  notes: string[];
}

export type TaskIntent =
  | "feature"
  | "bugfix"
  | "refactor"
  | "qa"
  | "design"
  | "security"
  | "optimization"
  | "docs";

export interface TaskAnalysisResult {
  task: string;
  intent: TaskIntent;
  recommendedRole: string;
  recommendedPhase: string;
  riskFlags: string[];
  keywords: string[];
}
