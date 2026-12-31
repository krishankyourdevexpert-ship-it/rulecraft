"use client";

import React, { useState } from "react";
import { Play, Copy, Check } from "lucide-react";
import type { TaskContextResult } from "@/lib/types";

const ROLE_PRESETS = [
  { slug: "senior-engineer", label: "Senior Engineer" },
  { slug: "fullstack-developer", label: "Full-Stack Dev" },
  { slug: "ui-ux-designer", label: "UI/UX Designer" },
  { slug: "qa-engineer", label: "Senior QA Analyst" },
] as const;

const INPUT_CLASS =
  "royal-glass-input w-full rounded-lg px-3.5 py-2 text-sm text-foreground placeholder:text-muted";

export function TaskSimulator() {
  const [task, setTask] = useState("Build a Next.js API endpoint and UI form with validation");
  const [stack, setStack] = useState("nextjs typescript tailwind");
  const [phase, setPhase] = useState("implement");
  const [role, setRole] = useState("fullstack-developer");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TaskContextResult | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleSimulate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task: task.trim(),
          stack: stack.trim() || undefined,
          phase: phase.trim() || undefined,
          role: role.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Simulation failed");
      setResult(data.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.summaryMarkdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Could not copy Markdown to clipboard.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="royal-glass-panel rounded-2xl p-5 sm:p-6">
        <p className="text-sm text-secondary">
          Preview the exact rules, role, workflow, hooks, and QA checklist that{" "}
          <code className="rounded-md border border-accent-border bg-accent-soft px-1.5 py-0.5 font-mono text-xs font-medium text-accent">
            resolve_task_context
          </code>{" "}
          returns to your AI agent.
        </p>

        <form onSubmit={handleSimulate} className="mt-5 space-y-4">
          <div>
            <label htmlFor="sim-task" className="mb-1.5 block text-xs font-semibold text-secondary">
              Task Description *
            </label>
            <input
              id="sim-task"
              type="text"
              required
              value={task}
              onChange={(e) => setTask(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="sim-stack" className="mb-1.5 block text-xs font-semibold text-secondary">
                Tech Stack
              </label>
              <input
                id="sim-stack"
                type="text"
                value={stack}
                onChange={(e) => setStack(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="sim-phase" className="mb-1.5 block text-xs font-semibold text-secondary">
                Phase
              </label>
              <select
                id="sim-phase"
                value={phase}
                onChange={(e) => setPhase(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="plan">plan</option>
                <option value="design">design</option>
                <option value="implement">implement</option>
                <option value="qa">qa</option>
                <option value="review">review</option>
              </select>
            </div>

            <div>
              <label htmlFor="sim-role" className="mb-1.5 block text-xs font-semibold text-secondary">
                Preferred Role
              </label>
              <input
                id="sim-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-muted">Quick roles:</span>
            {ROLE_PRESETS.map((preset) => {
              const active = role === preset.slug;
              return (
                <button
                  key={preset.slug}
                  type="button"
                  onClick={() => setRole(preset.slug)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-accent ${
                    active
                      ? "bg-foreground text-white"
                      : "border border-border-subtle bg-surface text-secondary hover:bg-surface-subtle hover:text-foreground"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="royal-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Play className="h-4 w-4" />
            {loading ? "Resolving..." : "Resolve task context"}
          </button>
        </form>
      </div>

      {result && (
        <div className="royal-glass-panel rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                Resolved Payload ({result.totalMatched} rules matched)
              </h3>
              <p className="text-xs text-muted">
                Exact Markdown returned by the Rulecraft resolver
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="royal-glass-btn inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-accent"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-muted" />
              )}
              {copied ? "Copied" : "Copy Markdown"}
            </button>
          </div>
          <pre className="royal-glass-input max-h-[500px] overflow-auto rounded-xl p-4 font-mono text-xs leading-relaxed text-secondary whitespace-pre-wrap">
            {result.summaryMarkdown}
          </pre>
        </div>
      )}
    </div>
  );
}
