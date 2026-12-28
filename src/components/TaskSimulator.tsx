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
  "royal-glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-[#14122b] placeholder:text-[#6b6987]";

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
    await navigator.clipboard.writeText(result.summaryMarkdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-5">
      <div className="royal-glass-panel rounded-3xl p-6">
        <p className="text-sm text-[#3b3a5c]">
          Preview the exact rules, role, workflow, hooks, and QA checklist that{" "}
          <code className="rounded-md border border-violet-200 bg-violet-50 px-1.5 py-0.5 font-mono text-xs font-medium text-violet-800">
            resolve_task_context
          </code>{" "}
          returns to your AI agent.
        </p>

        <form onSubmit={handleSimulate} className="mt-5 space-y-4">
          <div>
            <label htmlFor="sim-task" className="mb-1.5 block text-xs font-semibold text-[#3b3a5c]">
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
              <label htmlFor="sim-stack" className="mb-1.5 block text-xs font-semibold text-[#3b3a5c]">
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
              <label htmlFor="sim-phase" className="mb-1.5 block text-xs font-semibold text-[#3b3a5c]">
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
              <label htmlFor="sim-role" className="mb-1.5 block text-xs font-semibold text-[#3b3a5c]">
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

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#6b6987]">Quick roles:</span>
            {ROLE_PRESETS.map((preset) => {
              const active = role === preset.slug;
              return (
                <button
                  key={preset.slug}
                  type="button"
                  onClick={() => setRole(preset.slug)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-violet-700 ${
                    active
                      ? "royal-btn-primary text-white"
                      : "border border-indigo-100 bg-white/80 text-[#3b3a5c] hover:border-violet-200 hover:bg-white hover:text-[#14122b]"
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
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="royal-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-violet-700"
          >
            <Play className="h-4 w-4" />
            {loading ? "Resolving..." : "Resolve Task Context"}
          </button>
        </form>
      </div>

      {result && (
        <div className="royal-glass-panel rounded-3xl p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold tracking-tight text-[#14122b]">
                Resolved Payload ({result.totalMatched} rules matched)
              </h3>
              <p className="text-xs text-[#6b6987]">
                Exact Markdown returned by the Rulecraft resolver
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="royal-glass-btn inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#312e81] transition hover:text-[#14122b] focus-visible:outline-2 focus-visible:outline-violet-700"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied" : "Copy Markdown"}
            </button>
          </div>
          <pre className="royal-glass-input max-h-[500px] overflow-auto rounded-2xl p-4 font-mono text-xs leading-relaxed text-[#3b3a5c] whitespace-pre-wrap">
            {result.summaryMarkdown}
          </pre>
        </div>
      )}
    </div>
  );
}
