"use client";

import React, { useState } from "react";
import { X, Save, Trash2 } from "lucide-react";
import {
  CATEGORIES,
  CATEGORY_META,
  PRIORITIES,
  type Category,
  type Priority,
  type StandardEntry,
} from "@/lib/types";

interface EntryModalProps {
  initialEntry: StandardEntry | null;
  defaultCategory: Category;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function EntryModal({
  initialEntry,
  defaultCategory,
  onClose,
  onSaved,
}: EntryModalProps) {
  const isEditing = Boolean(initialEntry);
  const [category, setCategory] = useState<Category>(
    initialEntry?.category ?? defaultCategory
  );
  const [slug, setSlug] = useState(initialEntry?.slug ?? "");
  const [title, setTitle] = useState(initialEntry?.title ?? "");
  const [description, setDescription] = useState(initialEntry?.description ?? "");
  const [tagsText, setTagsText] = useState(initialEntry?.tags.join(", ") ?? "");
  const [appliesToText, setAppliesToText] = useState(
    initialEntry?.appliesTo.join(", ") ?? "all"
  );
  const [priority, setPriority] = useState<Priority>(
    initialEntry?.priority ?? "normal"
  );
  const [enabled, setEnabled] = useState(initialEntry?.enabled ?? true);
  const [alwaysOn, setAlwaysOn] = useState(initialEntry?.alwaysOn ?? false);
  const [content, setContent] = useState(initialEntry?.content ?? "");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const derivedSlug =
        slug.trim() ||
        title
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, "-")
          .replace(/^-+|-+$/g, "");

      const res = await fetch("/api/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          slug: derivedSlug,
          title: title.trim(),
          description: description.trim(),
          tags: tagsText
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          appliesTo: appliesToText
            .split(",")
            .map((a) => a.trim())
            .filter(Boolean),
          priority,
          enabled,
          alwaysOn,
          content: content.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to save entry");
      }
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save entry");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!initialEntry) return;
    setError(null);
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/entries/${initialEntry.category}/${initialEntry.slug}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to delete entry");
      }
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete entry");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#111622] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <h2 id="entry-modal-title" className="text-lg font-semibold">
            {isEditing ? `Edit ${initialEntry?.title}` : "New Rulecraft Entry"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4 overflow-y-auto p-6">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="entry-category" className="mb-1.5 block text-xs font-medium text-slate-300">
                Category
              </label>
              <select
                id="entry-category"
                value={category}
                disabled={isEditing}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-indigo-400"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="entry-priority" className="mb-1.5 block text-xs font-medium text-slate-300">
                Priority
              </label>
              <select
                id="entry-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-400"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="entry-title" className="mb-1.5 block text-xs font-medium text-slate-300">
                Title *
              </label>
              <input
                id="entry-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Next.js API Validation"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-indigo-400"
              />
            </div>

            <div>
              <label htmlFor="entry-slug" className="mb-1.5 block text-xs font-medium text-slate-300">
                Slug (auto-generated if blank)
              </label>
              <input
                id="entry-slug"
                type="text"
                disabled={isEditing}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="nextjs-api-validation"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-sm text-slate-100 placeholder:text-slate-500 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-indigo-400"
              />
            </div>
          </div>

          <div>
            <label htmlFor="entry-description" className="mb-1.5 block text-xs font-medium text-slate-300">
              Short Description
            </label>
            <input
              id="entry-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="When should an AI agent apply this rule?"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-indigo-400"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="entry-tags" className="mb-1.5 block text-xs font-medium text-slate-300">
                Tags (comma-separated)
              </label>
              <input
                id="entry-tags"
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="nextjs, api, zod, security"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-indigo-400"
              />
            </div>

            <div>
              <label htmlFor="entry-applies" className="mb-1.5 block text-xs font-medium text-slate-300">
                Applies To Stacks (comma-separated)
              </label>
              <input
                id="entry-applies"
                type="text"
                value={appliesToText}
                onChange={(e) => setAppliesToText(e.target.value)}
                placeholder="all, nextjs, typescript"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-indigo-400"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-200">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-500 focus-visible:outline-2 focus-visible:outline-indigo-400"
              />
              Enabled (active in Rulecraft)
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-200">
              <input
                type="checkbox"
                checked={alwaysOn}
                onChange={(e) => setAlwaysOn(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-500 focus-visible:outline-2 focus-visible:outline-indigo-400"
              />
              Always On (included in every task context)
            </label>
          </div>

          <div>
            <label htmlFor="entry-content" className="mb-1.5 block text-xs font-medium text-slate-300">
              Rules / Instructions (Markdown) *
            </label>
            <textarea
              id="entry-content"
              required
              rows={9}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="- Write clear, actionable bullet points for your AI agent..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-indigo-400"
            />
          </div>

          <div className="flex items-center justify-between border-t border-slate-800 pt-4">
            <div>
              {isEditing && (
                <button
                  type="button"
                  disabled={deleting || saving}
                  onClick={handleDelete}
                  className="inline-flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3.5 py-2 text-sm font-medium text-rose-200 hover:bg-rose-900/50 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                  {deleting ? "Deleting..." : "Delete"}
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-indigo-400"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || deleting}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-indigo-400"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Entry"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
