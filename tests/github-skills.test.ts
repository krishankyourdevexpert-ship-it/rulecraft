import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkSkillUpdates,
  discoverGitHubSkills,
  downloadGitHubSkillPreview,
} from "../src/lib/github-skills";
import { type StandardEntry } from "../src/lib/types";

describe("github-skills", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("discovers SKILL.md candidates from a GitHub repo tree", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        tree: [
          { path: "skills/react-best-practices/SKILL.md", type: "blob", sha: "abcdef1234567890" },
          { path: "README.md", type: "blob", sha: "1111111111111111" },
        ],
      }),
    }) as unknown as typeof fetch;

    const results = await discoverGitHubSkills({
      repo: "vercel-labs/agent-skills",
      query: "react",
      maxResults: 5,
    });

    expect(results).toHaveLength(1);
    expect(results[0].repo).toBe("vercel-labs/agent-skills");
    expect(results[0].path).toBe("skills/react-best-practices/SKILL.md");
    expect(results[0].sha).toBe("abcdef123456");
  });

  it("downloads and validates a remote SKILL.md without writing", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => `---
name: api-design
description: Build clean REST APIs with validation
version: 2.0.0
tags:
  - api
  - rest
---
- Validate all request inputs with strict schemas and return clear status codes.
`,
    }) as unknown as typeof fetch;

    const preview = await downloadGitHubSkillPreview({
      repo: "anthropics/skills",
      filePath: "skills/api-design/SKILL.md",
      existingEntries: [],
    });

    expect(preview.validation.valid).toBe(true);
    expect(preview.validation.normalized?.sourceType).toBe("github");
    expect(preview.validation.normalized?.sourceRepo).toBe("anthropics/skills");
    expect(preview.duplicates).toHaveLength(0);
  });

  it("detects up-to-date vs update-available commits", async () => {
    const entries: StandardEntry[] = [
      {
        category: "skills",
        slug: "skill-a",
        title: "Skill A",
        description: "desc",
        tags: [],
        appliesTo: ["all"],
        priority: "normal",
        enabled: true,
        alwaysOn: false,
        updatedAt: "2026-12-28T00:00:00.000Z",
        sourceType: "github",
        sourceRepo: "anthropics/skills",
        sourcePath: "skills/a/SKILL.md",
        sourceCommit: "abc123456789",
        content: "- Rules.",
      },
      {
        category: "skills",
        slug: "skill-b",
        title: "Skill B",
        description: "desc",
        tags: [],
        appliesTo: ["all"],
        priority: "normal",
        enabled: true,
        alwaysOn: false,
        updatedAt: "2026-12-28T00:00:00.000Z",
        sourceType: "github",
        sourceRepo: "anthropics/skills",
        sourcePath: "skills/b/SKILL.md",
        sourceCommit: "111111111111",
        content: "- Rules.",
      },
    ];

    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [{ sha: "abc1234567890000" }],
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [{ sha: "9999999999990000" }],
      }) as unknown as typeof fetch;

    const updates = await checkSkillUpdates(entries);
    expect(updates).toHaveLength(2);
    expect(updates[0].status).toBe("up-to-date");
    expect(updates[1].status).toBe("update-available");
  });
});
