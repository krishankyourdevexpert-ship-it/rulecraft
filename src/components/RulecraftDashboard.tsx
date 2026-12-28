"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Code2,
  FlaskConical,
  GitBranch,
  Layers,
  Palette,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Webhook,
  Edit3,
} from "lucide-react";
import {
  CATEGORIES,
  CATEGORY_META,
  type Category,
  type StandardEntry,
} from "@/lib/types";
import { EntryModal } from "./EntryModal";
import { TaskSimulator } from "./TaskSimulator";

type ActiveTab = "library" | "simulator";

interface StatsShape {
  total: number;
  enabled: number;
  byCategory: Record<Category, { total: number; enabled: number }>;
}

interface RulecraftDashboardProps {
  initialEntries: StandardEntry[];
  initialStats: StatsShape;
}

const CATEGORY_ICONS: Record<Category, React.ComponentType<{ className?: string }>> = {
  skills: Sparkles,
  roles: UserCheck,
  hooks: Webhook,
  workflows: GitBranch,
  design: Palette,
  development: Code2,
  "industry-standards": ShieldCheck,
  qa: FlaskConical,
};

const PRIORITY_STYLES: Record<string, string> = {
  critical: "border-rose-500/40 bg-rose-950/60 text-rose-200",
  high: "border-amber-500/40 bg-amber-950/60 text-amber-200",
  normal: "border-slate-700 bg-slate-800/70 text-slate-300",
};

export function RulecraftDashboard({
  initialEntries,
  initialStats,
}: RulecraftDashboardProps) {
  const [entries, setEntries] = useState<StandardEntry[]>(initialEntries);
  const [stats, setStats] = useState<StatsShape>(initialStats);
  const [activeTab, setActiveTab] = useState<ActiveTab>("library");
  const [selectedCategory, setSelectedCategory] = useState<Category | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalEntry, setModalEntry] = useState<StandardEntry | null | undefined>(undefined);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  async function refreshData() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/entries", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to load entries");
      setEntries(data.entries);
      setStats(data.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load entries");
    } finally {
      setLoading(false);
    }
  }

  async function handleToggleEnabled(entry: StandardEntry) {
    const key = `${entry.category}/${entry.slug}`;
    setTogglingKey(key);
    setError(null);
    try {
      const res = await fetch(`/api/entries/${entry.category}/${entry.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !entry.enabled }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to update status");
      }
      await refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setTogglingKey(null);
    }
  }

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (selectedCategory !== "all" && e.category !== selectedCategory) return false;
      if (!q) return true;
      const hay = `${e.title} ${e.description} ${e.tags.join(" ")} ${e.content}`.toLowerCase();
      return hay.includes(q);
    });
  }, [entries, selectedCategory, searchQuery]);

  return (
    <div className="flex min-h-screen flex-col bg-[#0b0e14] text-slate-100 lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full shrink-0 border-b border-slate-800/80 bg-[#0e131d] p-4 lg:w-72 lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between px-2 py-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white">Rulecraft</h1>
              <p className="text-xs text-slate-400">Local AI Standards Hub</p>
            </div>
          </div>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-950/60 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
            {stats.enabled}/{stats.total} active
          </span>
        </div>

        <nav aria-label="Primary Views" className="mt-5 space-y-1">
          <button
            type="button"
            onClick={() => setActiveTab("library")}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-indigo-400 ${
              activeTab === "library"
                ? "bg-indigo-600/20 text-indigo-300"
                : "text-slate-300 hover:bg-slate-800/70"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            Standards Library
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("simulator")}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-indigo-400 ${
              activeTab === "simulator"
                ? "bg-indigo-600/20 text-indigo-300"
                : "text-slate-300 hover:bg-slate-800/70"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            Task Context Simulator
          </button>
        </nav>

        {activeTab === "library" && (
          <div className="mt-6">
            <p className="px-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              8 Core Domains
            </p>
            <div className="mt-2 space-y-1">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-sm transition focus-visible:outline-2 focus-visible:outline-indigo-400 ${
                  selectedCategory === "all"
                    ? "bg-slate-800 text-white font-medium"
                    : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
                }`}
              >
                <span>All Domains</span>
                <span className="text-xs text-slate-500">{stats.total}</span>
              </button>

              {CATEGORIES.map((cat) => {
                const Icon = CATEGORY_ICONS[cat];
                const count = stats.byCategory[cat]?.total ?? 0;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-sm transition focus-visible:outline-2 focus-visible:outline-indigo-400 ${
                      selectedCategory === cat
                        ? "bg-slate-800 text-white font-medium"
                        : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{CATEGORY_META[cat].label}</span>
                    </span>
                    <span className="text-xs text-slate-500">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8">
        <div className="mx-auto max-w-5xl">
          {activeTab === "library" && (
            <div className="space-y-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-xl font-semibold text-white">
                    {selectedCategory === "all"
                      ? "All Standards & Rules"
                      : CATEGORY_META[selectedCategory].label}
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-400">
                    {selectedCategory === "all"
                      ? "Manage your skills, roles, hooks, workflows, design, dev, industry standards, and QA rules."
                      : CATEGORY_META[selectedCategory].description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setModalEntry(null)}
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-indigo-400"
                >
                  <Plus className="h-4 w-4" />
                  New Entry
                </button>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  aria-label="Search standards"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by title, tag, or rule content..."
                  className="w-full rounded-xl border border-slate-800 bg-[#111622] py-2.5 pr-4 pl-10 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-indigo-400"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
                >
                  {error}
                </div>
              )}

              {loading && (
                <div className="rounded-xl border border-slate-800 bg-[#111622] p-8 text-center text-sm text-slate-400">
                  Refreshing Rulecraft library...
                </div>
              )}

              {!loading && filteredEntries.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 bg-[#111622]/60 p-10 text-center">
                  <p className="text-sm font-medium text-slate-300">No entries match your filter.</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Try clearing your search or create a new entry for this domain.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {filteredEntries.map((entry) => {
                    const key = `${entry.category}/${entry.slug}`;
                    const Icon = CATEGORY_ICONS[entry.category];
                    return (
                      <article
                        key={key}
                        className={`flex flex-col justify-between rounded-xl border p-5 transition ${
                          entry.enabled
                            ? "border-slate-800 bg-[#111622]"
                            : "border-slate-800/50 bg-[#0d111a] opacity-65"
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2 text-xs text-slate-400">
                              <Icon className="h-3.5 w-3.5 text-indigo-400" />
                              <span>{CATEGORY_META[entry.category].label}</span>
                              <span>•</span>
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-medium uppercase ${
                                  PRIORITY_STYLES[entry.priority]
                                }`}
                              >
                                {entry.priority}
                              </span>
                              {entry.alwaysOn && (
                                <span className="rounded border border-indigo-500/40 bg-indigo-950/60 px-1.5 py-0.5 text-[10px] font-medium text-indigo-200">
                                  always-on
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={togglingKey === key}
                              onClick={() => handleToggleEnabled(entry)}
                              aria-label={`${entry.enabled ? "Disable" : "Enable"} ${entry.title}`}
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition focus-visible:outline-2 focus-visible:outline-indigo-400 ${
                                entry.enabled
                                  ? "bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                                  : "bg-slate-800 text-slate-400 hover:bg-slate-700"
                              }`}
                            >
                              {entry.enabled ? "Enabled" : "Disabled"}
                            </button>
                          </div>

                          <h3 className="mt-3 text-base font-semibold text-white">
                            {entry.title}
                          </h3>
                          {entry.description && (
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">
                              {entry.description}
                            </p>
                          )}
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
                          <div className="flex flex-wrap gap-1.5">
                            {entry.tags.slice(0, 3).map((tag) => (
                              <span
                                key={tag}
                                className="rounded bg-slate-800/90 px-2 py-0.5 font-mono text-[11px] text-slate-300"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => setModalEntry(entry)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-indigo-400"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === "simulator" && <TaskSimulator />}
        </div>
      </main>

      {modalEntry !== undefined && (
        <EntryModal
          initialEntry={modalEntry}
          defaultCategory={selectedCategory === "all" ? "skills" : selectedCategory}
          onClose={() => setModalEntry(undefined)}
          onSaved={refreshData}
        />
      )}
    </div>
  );
}
