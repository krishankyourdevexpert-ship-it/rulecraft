"use client";

import React, { useState } from "react";
import { Play, Copy, Check } from "lucide-react";
import type { TaskContextResult } from "@/lib/types";

export function TaskSimulator() {
  const [task, setTask] = useState("Build a Next.js API endpoint and UI form with validation");
  const [stack, setStack] = useState("nextjs typescript tailwind");
  const [phase, setPhase] = useState("implement");
  const [role, setRole] = useState("senior-engineer");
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
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-[#111622] p-6">
        <h2 className="text-lg font-semibold text-slate-100">
          Task Context Simulator
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Preview the exact rules, role, workflow, hooks, and QA checklist that{" "}
          <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-indigo-300">
            resolve_task_context
          </code>{" "}
          returns to your AI agent.
        </p>

        <form onSubmit={handleSimulate} className="mt-5 space-y-4">
          <div>
            <label htmlFor="sim-task" className="mb-1.5 block text-xs font-medium text-slate-300">
              Task Description *
            </label>
            <input
              id="sim-task"
              type="text"
              required
              value={task}
              onChange={(e) => setTask(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="sim-stack" className="mb-1.5 block text-xs font-medium text-slate-300">
                Tech Stack
              </label>
              <input
                id="sim-stack"
                type="text"
                value={stack}
                onChange={(e) => setStack(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
              />
            </div>

            <div>
              <label htmlFor="sim-phase" className="mb-1.5 block text-xs font-medium text-slate-300">
                Phase
              </label>
              <select
                id="sim-phase"
                value={phase}
                onChange={(e) => setPhase(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
              >
                <option value="plan">plan</option>
                <option value="design">design</option>
                <option value="implement">implement</option>
                <option value="qa">qa</option>
                <option value="review">review</option>
              </select>
            </div>

            <div>
              <label htmlFor="sim-role" className="mb-1.5 block text-xs font-medium text-slate-300">
                Preferred Role
              </label>
              <input
                id="sim-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
              />
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-2 text-sm text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-indigo-400"
          >
            <Play className="h-4 w-4" />
            {loading ? "Resolving..." : "Resolve Task Context"}
          </button>
        </form>
      </div>

      {result && (
        <div className="rounded-xl border border-slate-800 bg-[#111622] p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-100">
                Resolved Payload ({result.totalMatched} rules matched)
              </h3>
              <p className="text-xs text-slate-400">
                Exact Markdown returned by the Rulecraft resolver
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-indigo-400"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy Markdown"}
            </button>
          </div>
          <pre className="max-h-[480px] overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200 whitespace-pre-wrap">
            {result.summaryMarkdown}
          </pre>
        </div>
      )}
    </div>
  );
}
