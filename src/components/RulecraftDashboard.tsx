"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  Code2,
  Copy,
  Edit3,
  FlaskConical,
  GitBranch,
  Layers,
  Palette,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
  UserCheck,
  Webhook,
} from "lucide-react";
import {
  CATEGORIES,
  CATEGORY_META,
  type Category,
  type StandardEntry,
} from "@/lib/types";
import { EntryModal } from "./EntryModal";
import { TaskSimulator } from "./TaskSimulator";
import { RuleStack3D } from "./RuleStack3D";
import { HomeIntro3D } from "./HomeIntro3D";

type ActiveTab = "library" | "simulator";
type QuickFilter = "all" | "alwaysOn" | "critical" | "high" | "enabled" | "disabled";

const LIVE_MCP_URL = "https://rulecraft-gilt.vercel.app/api/mcp";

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
  critical: "border-rose-200 bg-rose-50 text-rose-700",
  high: "border-amber-200 bg-amber-50 text-amber-800",
  normal: "border-border-subtle bg-surface-subtle text-secondary",
};

const QUICK_FILTERS: Array<{ id: QuickFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "alwaysOn", label: "Always-On" },
  { id: "critical", label: "Critical" },
  { id: "high", label: "High" },
  { id: "enabled", label: "Enabled" },
  { id: "disabled", label: "Disabled" },
];

export function RulecraftDashboard({
  initialEntries,
  initialStats,
}: RulecraftDashboardProps) {
  const [entries, setEntries] = useState<StandardEntry[]>(initialEntries);
  const [stats, setStats] = useState<StatsShape>(initialStats);
  const [activeTab, setActiveTab] = useState<ActiveTab>("library");
  const [selectedCategory, setSelectedCategory] = useState<Category | "all">("all");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalEntry, setModalEntry] = useState<StandardEntry | null | undefined>(undefined);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [copiedMcp, setCopiedMcp] = useState(false);

  const alwaysOnCount = useMemo(
    () => entries.filter((e) => e.enabled && e.alwaysOn).length,
    [entries]
  );

  const rolesCount = stats.byCategory.roles?.enabled ?? 0;
  const hasActiveFilters =
    selectedCategory !== "all" || quickFilter !== "all" || searchQuery.trim().length > 0;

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

  async function handleCopyMcpUrl() {
    try {
      await navigator.clipboard.writeText(LIVE_MCP_URL);
      setCopiedMcp(true);
      setTimeout(() => setCopiedMcp(false), 1800);
    } catch {
      setError("Could not copy MCP URL to clipboard.");
    }
  }

  function resetFilters() {
    setSelectedCategory("all");
    setQuickFilter("all");
    setSearchQuery("");
  }

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (selectedCategory !== "all" && e.category !== selectedCategory) return false;
      if (quickFilter === "alwaysOn" && !e.alwaysOn) return false;
      if (quickFilter === "critical" && e.priority !== "critical") return false;
      if (quickFilter === "high" && e.priority !== "high") return false;
      if (quickFilter === "enabled" && !e.enabled) return false;
      if (quickFilter === "disabled" && e.enabled) return false;
      if (!q) return true;
      const hay = `${e.title} ${e.description} ${e.tags.join(" ")} ${e.content}`.toLowerCase();
      return hay.includes(q);
    });
  }, [entries, selectedCategory, quickFilter, searchQuery]);

  return (
    <>
      <HomeIntro3D
        entries={entries}
        copied={copiedMcp}
        onCopyEndpoint={handleCopyMcpUrl}
        onOpenEntry={setModalEntry}
      />

      <div
        id="library"
        className="flex min-h-screen flex-col gap-4 p-3 sm:p-5 lg:flex-row lg:gap-6 lg:p-6"
      >
        {/* Sidebar */}
        <aside className="royal-glass-panel flex w-full shrink-0 flex-col rounded-2xl p-4 lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)] lg:w-[272px] lg:overflow-y-auto">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2.5">
              <div className="royal-btn-primary flex h-9 w-9 items-center justify-center rounded-xl text-white">
                <Layers className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-sm font-semibold tracking-tight text-foreground">
                  Rulecraft
                </p>
                <p className="text-[11px] text-muted">AI Standards Hub</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700 tabular-nums">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {stats.enabled}/{stats.total}
            </span>
          </div>

          <nav aria-label="Primary Views" className="mt-5 space-y-1">
            <button
              type="button"
              onClick={() => setActiveTab("library")}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-accent ${
                activeTab === "library"
                  ? "bg-accent-soft text-accent"
                  : "text-secondary hover:bg-surface-subtle hover:text-foreground"
              }`}
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              Standards Library
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("simulator")}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-accent ${
                activeTab === "simulator"
                  ? "bg-accent-soft text-accent"
                  : "text-secondary hover:bg-surface-subtle hover:text-foreground"
              }`}
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              Context Simulator
            </button>
          </nav>

          {activeTab === "library" && (
            <div className="mt-6 flex-1">
              <p className="px-3 text-xs font-semibold text-muted">Domains</p>
              <div className="mt-2 flex gap-1 overflow-x-auto pb-1 lg:block lg:space-y-0.5 lg:overflow-visible lg:pb-0">
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className={`flex shrink-0 items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-sm whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-accent lg:w-full ${
                    selectedCategory === "all"
                      ? "bg-surface-subtle font-semibold text-foreground"
                      : "text-secondary hover:bg-surface-hover hover:text-foreground"
                  }`}
                >
                  <span>All Domains</span>
                  <span className="font-mono text-[11px] text-muted tabular-nums">
                    {stats.total}
                  </span>
                </button>

                {CATEGORIES.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat];
                  const meta = CATEGORY_META[cat];
                  const count = stats.byCategory[cat]?.total ?? 0;
                  const isSelected = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`flex shrink-0 items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-sm whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-accent lg:w-full ${
                        isSelected
                          ? "bg-surface-subtle font-semibold text-foreground"
                          : "text-secondary hover:bg-surface-hover hover:text-foreground"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isSelected ? "text-accent" : "text-muted"
                          }`}
                        />
                        <span className="truncate">{meta.label}</span>
                      </span>
                      <span className="font-mono text-[11px] text-muted tabular-nums">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* MCP Endpoint Card */}
          <div className="mt-6 hidden rounded-xl border border-slate-800 bg-slate-950 p-3.5 text-white lg:block">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-200">
                <Terminal className="h-3.5 w-3.5 text-indigo-400" />
                MCP Endpoint
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                read-only
              </span>
            </div>
            <p
              className="mt-2 truncate rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-[10.5px] text-slate-300"
              title={LIVE_MCP_URL}
            >
              {LIVE_MCP_URL}
            </p>
            <button
              type="button"
              onClick={handleCopyMcpUrl}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-indigo-400"
            >
              {copiedMcp ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-slate-400" />
                  Copy endpoint
                </>
              )}
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-6xl space-y-5">
            {activeTab === "library" ? (
              <section className="royal-glass-hero grid gap-5 rounded-2xl p-4 sm:p-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                <div className="flex min-w-0 flex-col justify-between gap-6">
                  <div>
                    <h2 className="text-3xl font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-4xl">
                      Your rule library
                    </h2>
                    <p className="mt-3 max-w-[52ch] text-sm leading-relaxed text-secondary">
                      Add, edit and switch rules on or off. Pick a stack in the view to filter the
                      list below.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setModalEntry(null)}
                        className="royal-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        <Plus className="h-4 w-4" />
                        New entry
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyMcpUrl}
                        className="royal-glass-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium text-foreground focus-visible:outline-2 focus-visible:outline-accent"
                      >
                        {copiedMcp ? (
                          <Check className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Copy className="h-4 w-4 text-muted" />
                        )}
                        {copiedMcp ? "Copied" : "Copy MCP endpoint"}
                      </button>
                    </div>
                  </div>

                  <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-border-subtle pt-4 sm:grid-cols-4 xl:grid-cols-2">
                    {[
                      ["Total rules", stats.total],
                      ["Enabled", stats.enabled],
                      ["Always-on", alwaysOnCount],
                      ["Active roles", rolesCount],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-xs font-medium text-muted">{label}</dt>
                        <dd className="mt-0.5 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <RuleStack3D
                  entries={entries}
                  selected={selectedCategory}
                  onSelect={setSelectedCategory}
                />
              </section>
            ) : (
              <section className="royal-glass-hero rounded-2xl p-5 sm:p-6">
                <h2 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-[28px]">
                  Task Context Simulator
                </h2>
                <p className="mt-1.5 max-w-[68ch] text-sm leading-relaxed text-secondary">
                  Preview the exact rules, agent role, workflow, and QA checks returned to
                  connected AI agents.
                </p>
              </section>
            )}

            {activeTab === "library" && (
              <div className="space-y-4">
                <div className="pt-2">
                  <h3 className="text-xl font-semibold tracking-tight text-foreground">
                    {selectedCategory === "all"
                      ? "All standards and rules"
                      : CATEGORY_META[selectedCategory].label}
                  </h3>
                  {selectedCategory !== "all" && (
                    <p className="mt-1 max-w-[68ch] text-sm text-secondary">
                      {CATEGORY_META[selectedCategory].description}
                    </p>
                  )}
                </div>

                {/* Search + Filter Toolbar */}
                <div className="royal-glass-panel flex flex-col gap-3 rounded-xl p-3 xl:flex-row xl:items-center xl:justify-between">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input
                      type="search"
                      aria-label="Search standards"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by title, tag, role, or rule content..."
                      className="royal-glass-input w-full rounded-lg py-2 pr-3 pl-9 text-sm text-foreground placeholder:text-muted"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {QUICK_FILTERS.map((f) => {
                      const active = quickFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setQuickFilter(f.id)}
                          className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-accent ${
                            active
                              ? "bg-foreground text-white"
                              : "text-secondary hover:bg-surface-subtle hover:text-foreground"
                          }`}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                  >
                    {error}
                  </div>
                )}

                {loading && (
                  <div
                    aria-live="polite"
                    aria-label="Loading standards"
                    className="grid grid-cols-1 gap-4 md:grid-cols-2"
                  >
                    {Array.from({ length: 4 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="royal-glass-card h-44 animate-pulse rounded-xl p-5"
                      >
                        <div className="h-4 w-28 rounded bg-surface-subtle" />
                        <div className="mt-4 h-5 w-2/3 rounded bg-surface-subtle" />
                        <div className="mt-2 h-3 w-1/3 rounded bg-surface-subtle" />
                        <div className="mt-4 h-3 w-full rounded bg-surface-subtle" />
                      </div>
                    ))}
                  </div>
                )}

                {!loading && filteredEntries.length === 0 ? (
                  <div className="royal-glass-panel rounded-2xl border-dashed p-12 text-center">
                    <p className="text-sm font-semibold text-foreground">
                      No standards match your filters
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Adjust your search query or reset filters to view all entries.
                    </p>
                    <div className="mt-4 flex items-center justify-center gap-2">
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="royal-glass-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium text-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reset filters
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setModalEntry(null)}
                        className="royal-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium text-white focus-visible:outline-2 focus-visible:outline-accent"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Create entry
                      </button>
                    </div>
                  </div>
                ) : (
                  !loading && (
                    <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                      {filteredEntries.map((entry) => {
                        const key = `${entry.category}/${entry.slug}`;
                        const meta = CATEGORY_META[entry.category];
                        const Icon = CATEGORY_ICONS[entry.category];
                        const updatedDate = entry.updatedAt ? entry.updatedAt.slice(0, 10) : "";

                        return (
                          <article
                            key={key}
                            className={`royal-glass-card flex flex-col justify-between rounded-xl p-5 ${
                              entry.enabled ? "hover:-translate-y-0.5" : "opacity-65"
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-border-subtle bg-surface-subtle text-secondary">
                                    <Icon className="h-3.5 w-3.5" />
                                  </span>
                                  <span className="font-medium text-secondary">
                                    {meta.label}
                                  </span>
                                  <span
                                    className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                                      PRIORITY_STYLES[entry.priority]
                                    }`}
                                  >
                                    {entry.priority}
                                  </span>
                                  {entry.alwaysOn && (
                                    <span className="rounded-md border border-accent-border bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent uppercase tracking-wide">
                                      always-on
                                    </span>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  disabled={togglingKey === key}
                                  onClick={() => handleToggleEnabled(entry)}
                                  aria-label={`${entry.enabled ? "Disable" : "Enable"} ${entry.title}`}
                                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium transition disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent ${
                                    entry.enabled
                                      ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                      : "border-border-subtle bg-surface-subtle text-muted hover:text-foreground"
                                  }`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      entry.enabled ? "bg-emerald-500" : "bg-slate-400"
                                    }`}
                                  />
                                  {entry.enabled ? "On" : "Off"}
                                </button>
                              </div>

                              <h4 className="mt-3.5 text-[15px] font-semibold tracking-tight text-foreground">
                                {entry.title}
                              </h4>
                              <p className="mt-0.5 font-mono text-[11px] text-muted">
                                {key}
                              </p>
                              {entry.description && (
                                <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-secondary">
                                  {entry.description}
                                </p>
                              )}
                            </div>

                            <div className="mt-4 flex items-center justify-between gap-2 border-t border-border-subtle pt-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {entry.tags.slice(0, 3).map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded-md bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-secondary"
                                  >
                                    #{tag}
                                  </span>
                                ))}
                              </div>

                              <div className="flex shrink-0 items-center gap-2.5">
                                {updatedDate && (
                                  <span className="hidden font-mono text-[10px] text-muted tabular-nums sm:inline">
                                    {updatedDate}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setModalEntry(entry)}
                                  className="royal-glass-btn inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-accent"
                                >
                                  <Edit3 className="h-3.5 w-3.5 text-muted" />
                                  Edit
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )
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
    </>
  );
}
