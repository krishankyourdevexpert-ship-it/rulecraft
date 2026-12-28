"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  Code2,
  Copy,
  Crown,
  Edit3,
  FlaskConical,
  GitBranch,
  Layers,
  Palette,
  Plus,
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

const CATEGORY_ACCENT_STYLES: Record<string, string> = {
  indigo: "bg-indigo-50/90 text-indigo-700 border-indigo-200/70",
  violet: "bg-violet-50/90 text-violet-700 border-violet-200/70",
  amber: "bg-amber-50/90 text-amber-800 border-amber-200/70",
  cyan: "bg-sky-50/90 text-sky-700 border-sky-200/70",
  pink: "bg-fuchsia-50/90 text-fuchsia-700 border-fuchsia-200/70",
  emerald: "bg-emerald-50/90 text-emerald-700 border-emerald-200/70",
  orange: "bg-orange-50/90 text-orange-800 border-orange-200/70",
  rose: "bg-rose-50/90 text-rose-700 border-rose-200/70",
};

const PRIORITY_STYLES: Record<string, string> = {
  critical: "border-rose-200 bg-rose-50 text-rose-800",
  high: "border-amber-200 bg-amber-50 text-amber-800",
  normal: "border-indigo-100 bg-slate-50 text-[#3b3a5c]",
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
    <div className="flex min-h-screen flex-col gap-4 p-3 sm:p-5 lg:flex-row lg:gap-6 lg:p-6">
      {/* Floating Royal Glass Sidebar */}
      <aside className="royal-glass-panel flex w-full shrink-0 flex-col rounded-3xl p-5 lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)] lg:w-[292px] lg:overflow-y-auto">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-3">
            <div className="royal-btn-primary relative flex h-11 w-11 items-center justify-center rounded-2xl text-white">
              <Layers className="h-5 w-5" />
              <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-amber-400" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-[#14122b]">
                Rulecraft
              </h1>
              <p className="text-[11px] font-medium text-[#6b6987]">
                Royal AI Standards
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/90 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {stats.enabled}/{stats.total}
          </span>
        </div>

        <nav aria-label="Primary Views" className="mt-6 space-y-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("library")}
            className={`relative flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-violet-700 ${
              activeTab === "library"
                ? "border border-violet-200/90 bg-gradient-to-r from-violet-50 to-indigo-50/70 text-[#3b0764] shadow-xs"
                : "border border-transparent text-[#3b3a5c] hover:bg-white/75 hover:text-[#14122b]"
            }`}
          >
            {activeTab === "library" && (
              <span className="absolute top-2 bottom-2 left-1 w-1 rounded-full bg-gradient-to-b from-indigo-700 to-violet-600" />
            )}
            <BookOpen className="h-4 w-4 text-violet-700" />
            Standards Library
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("simulator")}
            className={`relative flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-violet-700 ${
              activeTab === "simulator"
                ? "border border-violet-200/90 bg-gradient-to-r from-violet-50 to-indigo-50/70 text-[#3b0764] shadow-xs"
                : "border border-transparent text-[#3b3a5c] hover:bg-white/75 hover:text-[#14122b]"
            }`}
          >
            {activeTab === "simulator" && (
              <span className="absolute top-2 bottom-2 left-1 w-1 rounded-full bg-gradient-to-b from-indigo-700 to-violet-600" />
            )}
            <Sparkles className="h-4 w-4 text-amber-600" />
            Task Context Simulator
          </button>
        </nav>

        {activeTab === "library" && (
          <div className="mt-6 flex-1">
            <p className="px-2.5 text-[10px] font-bold tracking-[0.14em] text-[#6b6987] uppercase">
              8 Core Domains
            </p>
            <div className="mt-2.5 space-y-1">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition focus-visible:outline-2 focus-visible:outline-violet-700 ${
                  selectedCategory === "all"
                    ? "border border-violet-200/80 bg-white/95 font-semibold text-[#14122b] shadow-xs"
                    : "border border-transparent text-[#3b3a5c] hover:bg-white/65 hover:text-[#14122b]"
                }`}
              >
                <span>All Domains</span>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-medium text-indigo-800">
                  {stats.total}
                </span>
              </button>

              {CATEGORIES.map((cat) => {
                const Icon = CATEGORY_ICONS[cat];
                const meta = CATEGORY_META[cat];
                const count = stats.byCategory[cat]?.total ?? 0;
                const style = CATEGORY_ACCENT_STYLES[meta.accent] ?? CATEGORY_ACCENT_STYLES.indigo;
                const isSelected = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-sm transition focus-visible:outline-2 focus-visible:outline-violet-700 ${
                      isSelected
                        ? "border border-violet-200/80 bg-white/95 font-semibold text-[#14122b] shadow-xs"
                        : "border border-transparent text-[#3b3a5c] hover:bg-white/65 hover:text-[#14122b]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border ${style}`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">{meta.label}</span>
                    </span>
                    <span className="rounded-full bg-slate-100/90 px-2 py-0.5 font-mono text-[11px] text-[#6b6987]">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Royal MCP Status Card */}
        <div className="mt-6 rounded-2xl border border-indigo-200/70 bg-gradient-to-br from-[#1e1b4b] via-[#312e81] to-[#4c1d95] p-4 text-white shadow-[0_14px_30px_-14px_rgba(49,46,129,0.6)]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-indigo-100">
              <Terminal className="h-3.5 w-3.5 text-amber-300" />
              Live MCP Server
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/30 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-medium text-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
              read-only
            </span>
          </div>
          <p
            className="mt-2.5 truncate rounded-lg border border-white/10 bg-white/10 px-2.5 py-1.5 font-mono text-[10.5px] text-indigo-100"
            title={LIVE_MCP_URL}
          >
            {LIVE_MCP_URL}
          </p>
          <button
            type="button"
            onClick={handleCopyMcpUrl}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/15 px-3 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            {copiedMcp ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-300" />
                Copied URL
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-amber-200" />
                Copy MCP Endpoint
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-6xl space-y-5">
          {/* Editorial Royal Glass Hero */}
          <section className="royal-glass-hero rounded-3xl p-6 sm:p-7">
            {/* Decorative graphic rings */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full border border-violet-300/35 bg-gradient-to-br from-violet-200/30 to-amber-100/20 blur-sm"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-6 right-12 h-28 w-28 rounded-full border border-amber-300/30"
            />

            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-50/90 px-3 py-1 text-[10px] font-bold tracking-[0.12em] text-amber-800 uppercase shadow-xs">
                  <Crown className="h-3 w-3 text-amber-600" />
                  Rulecraft Control Center
                </span>
                <h2 className="mt-3 text-2xl font-bold tracking-[-0.025em] text-[#14122b] sm:text-3xl">
                  {activeTab === "simulator"
                    ? "Task Context Simulator"
                    : selectedCategory === "all"
                      ? "All Standards & Rules"
                      : CATEGORY_META[selectedCategory].label}
                </h2>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#3b3a5c]">
                  {activeTab === "simulator"
                    ? "Preview the exact global policy, role persona, and matched skills served to any connected AI agent."
                    : selectedCategory === "all"
                      ? "Precision-crafted skills, roles, hooks, workflows, design tokens, security standards, and QA playbooks."
                      : CATEGORY_META[selectedCategory].description}
                </p>
              </div>

              {activeTab === "library" && (
                <button
                  type="button"
                  onClick={() => setModalEntry(null)}
                  className="royal-btn-primary inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-violet-700"
                >
                  <Plus className="h-4 w-4" />
                  New Entry
                </button>
              )}
            </div>

            {/* 4 Sculpted Metric Tiles */}
            <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-white/90 bg-white/78 px-4 py-3.5 shadow-[0_8px_20px_-12px_rgba(49,46,129,0.16)]">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold tracking-wide text-[#6b6987] uppercase">
                    Total Rules
                  </p>
                  <span className="h-2 w-2 rounded-full bg-indigo-700" />
                </div>
                <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-[#14122b]">
                  {stats.total}
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/75 px-4 py-3.5 shadow-[0_8px_20px_-12px_rgba(16,185,129,0.2)]">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold tracking-wide text-emerald-800 uppercase">
                    Active
                  </p>
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                </div>
                <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-emerald-900">
                  {stats.enabled}
                </p>
              </div>

              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/75 px-4 py-3.5 shadow-[0_8px_20px_-12px_rgba(217,119,6,0.22)]">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold tracking-wide text-amber-800 uppercase">
                    Always-On
                  </p>
                  <Crown className="h-3.5 w-3.5 text-amber-600" />
                </div>
                <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-amber-900">
                  {alwaysOnCount}
                </p>
              </div>

              <div className="rounded-2xl border border-violet-200/80 bg-violet-50/75 px-4 py-3.5 shadow-[0_8px_20px_-12px_rgba(109,40,217,0.22)]">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold tracking-wide text-violet-800 uppercase">
                    Agent Roles
                  </p>
                  <UserCheck className="h-3.5 w-3.5 text-violet-700" />
                </div>
                <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-violet-950">
                  {rolesCount}
                </p>
              </div>
            </div>
          </section>

          {activeTab === "library" && (
            <div className="space-y-4">
              {/* Search + Quick Filter Toolbar */}
              <div className="royal-glass-panel flex flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6b6987]" />
                  <input
                    type="search"
                    aria-label="Search standards"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search standards by title, tag, role, or rule content..."
                    className="royal-glass-input w-full rounded-xl py-2.5 pr-4 pl-10 text-sm text-[#14122b] placeholder:text-[#6b6987]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_FILTERS.map((f) => {
                    const active = quickFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setQuickFilter(f.id)}
                        className={`rounded-full px-3 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-violet-700 ${
                          active
                            ? "royal-btn-primary text-white"
                            : "border border-indigo-100 bg-white/75 text-[#3b3a5c] hover:border-violet-200 hover:bg-white hover:text-[#14122b]"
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
                  className="rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-800 backdrop-blur-md"
                >
                  {error}
                </div>
              )}

              {loading && (
                <div className="royal-glass-panel rounded-2xl p-10 text-center text-sm text-[#3b3a5c]">
                  Refreshing Rulecraft library...
                </div>
              )}

              {!loading && filteredEntries.length === 0 ? (
                <div className="royal-glass-panel rounded-3xl border-dashed p-14 text-center">
                  <p className="text-sm font-semibold text-[#14122b]">
                    No entries match your current filters.
                  </p>
                  <p className="mt-1 text-xs text-[#6b6987]">
                    Clear your search or quick filter, or create a new entry for this domain.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {filteredEntries.map((entry) => {
                    const key = `${entry.category}/${entry.slug}`;
                    const meta = CATEGORY_META[entry.category];
                    const Icon = CATEGORY_ICONS[entry.category];
                    const style = CATEGORY_ACCENT_STYLES[meta.accent] ?? CATEGORY_ACCENT_STYLES.indigo;
                    const updatedDate = entry.updatedAt ? entry.updatedAt.slice(0, 10) : "";

                    return (
                      <article
                        key={key}
                        className={`royal-glass-card group flex flex-col justify-between rounded-3xl p-5 sm:p-6 ${
                          entry.enabled ? "hover:-translate-y-1" : "opacity-65"
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span
                                className={`flex h-9 w-9 items-center justify-center rounded-2xl border shadow-xs ${style}`}
                              >
                                <Icon className="h-4 w-4" />
                              </span>
                              <span className="font-semibold text-[#3b3a5c]">
                                {meta.label}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                  PRIORITY_STYLES[entry.priority]
                                }`}
                              >
                                {entry.priority}
                              </span>
                              {entry.alwaysOn && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/80 bg-amber-50/90 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                  <Crown className="h-2.5 w-2.5 text-amber-600" />
                                  always-on
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={togglingKey === key}
                              onClick={() => handleToggleEnabled(entry)}
                              aria-label={`${entry.enabled ? "Disable" : "Enable"} ${entry.title}`}
                              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-violet-700 ${
                                entry.enabled
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                  : "border-slate-200 bg-slate-100 text-[#6b6987] hover:bg-slate-200 hover:text-[#14122b]"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  entry.enabled ? "bg-emerald-500" : "bg-slate-400"
                                }`}
                              />
                              {entry.enabled ? "Enabled" : "Disabled"}
                            </button>
                          </div>

                          <h3 className="mt-4 text-[17px] font-bold tracking-tight text-[#14122b]">
                            {entry.title}
                          </h3>
                          <p className="mt-0.5 font-mono text-[11px] text-[#6b6987]">
                            {key}
                          </p>
                          {entry.description && (
                            <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-[#3b3a5c]">
                              {entry.description}
                            </p>
                          )}
                        </div>

                        <div className="mt-5 flex items-center justify-between gap-2 border-t border-indigo-100/80 pt-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {entry.tags.slice(0, 3).map((tag) => (
                              <span
                                key={tag}
                                className="rounded-md border border-indigo-100 bg-white/90 px-2 py-0.5 font-mono text-[11px] text-[#3b3a5c]"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>

                          <div className="flex shrink-0 items-center gap-2.5">
                            {updatedDate && (
                              <span className="hidden font-mono text-[10px] text-[#6b6987] sm:inline">
                                {updatedDate}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setModalEntry(entry)}
                              className="royal-glass-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#4c1d95] transition hover:text-[#1e1b33] focus-visible:outline-2 focus-visible:outline-violet-700"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                          </div>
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
