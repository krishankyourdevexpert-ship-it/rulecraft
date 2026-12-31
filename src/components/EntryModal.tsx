"use client";

import React, { useEffect, useState } from "react";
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

const INPUT_CLASS =
  "royal-glass-input w-full rounded-lg px-3.5 py-2 text-sm text-foreground placeholder:text-muted disabled:opacity-60";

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

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !saving && !deleting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, saving, deleting]);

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving && !deleting) {
          onClose();
        }
      }}
    >
      <div className="royal-glass-modal flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl text-foreground">
        <div className="flex items-center justify-between border-b border-border-subtle bg-surface-hover px-6 py-4">
          <h2 id="entry-modal-title" className="text-base font-semibold tracking-tight text-foreground">
            {isEditing ? `Edit ${initialEntry?.title}` : "New Rulecraft Entry"}
          </h2>
          <button
            type="button"
            disabled={saving || deleting}
            onClick={onClose}
            aria-label="Close modal"
            className="royal-glass-btn rounded-lg p-1.5 text-secondary hover:text-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4 overflow-y-auto p-6">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="entry-category" className="mb-1.5 block text-xs font-semibold text-secondary">
                Category
              </label>
              <select
                id="entry-category"
                value={category}
                disabled={isEditing}
                onChange={(e) => setCategory(e.target.value as Category)}
                className={INPUT_CLASS}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="entry-priority" className="mb-1.5 block text-xs font-semibold text-secondary">
                Priority
              </label>
              <select
                id="entry-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className={INPUT_CLASS}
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
              <label htmlFor="entry-title" className="mb-1.5 block text-xs font-semibold text-secondary">
                Title *
              </label>
              <input
                id="entry-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Next.js API Validation"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="entry-slug" className="mb-1.5 block text-xs font-semibold text-secondary">
                Slug (auto-generated if blank)
              </label>
              <input
                id="entry-slug"
                type="text"
                disabled={isEditing}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="nextjs-api-validation"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="entry-description" className="mb-1.5 block text-xs font-semibold text-secondary">
              Short Description
            </label>
            <input
              id="entry-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="When should an AI agent apply this rule?"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="entry-tags" className="mb-1.5 block text-xs font-semibold text-secondary">
                Tags (comma-separated)
              </label>
              <input
                id="entry-tags"
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="nextjs, api, zod, security"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="entry-applies" className="mb-1.5 block text-xs font-semibold text-secondary">
                Applies To Stacks (comma-separated)
              </label>
              <input
                id="entry-applies"
                type="text"
                value={appliesToText}
                onChange={(e) => setAppliesToText(e.target.value)}
                placeholder="all, nextjs, typescript"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-secondary">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-indigo-200 accent-violet-700 focus-visible:outline-2 focus-visible:outline-violet-700"
              />
              Enabled (active in Rulecraft)
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-secondary">
              <input
                type="checkbox"
                checked={alwaysOn}
                onChange={(e) => setAlwaysOn(e.target.checked)}
                className="h-4 w-4 rounded border-amber-300 accent-amber-600 focus-visible:outline-2 focus-visible:outline-amber-600"
              />
              Always On (included in every task context)
            </label>
          </div>

          <div>
            <label htmlFor="entry-content" className="mb-1.5 block text-xs font-semibold text-secondary">
              Rules / Instructions (Markdown) *
            </label>
            <textarea
              id="entry-content"
              required
              rows={9}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="- Write clear, actionable bullet points for your AI agent..."
              className={`${INPUT_CLASS} font-mono leading-relaxed`}
            />
          </div>

          <div className="flex items-center justify-between border-t border-border-subtle pt-4">
            <div>
              {isEditing && (
                <button
                  type="button"
                  disabled={deleting || saving}
                  onClick={handleDelete}
                  className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                  {deleting ? "Deleting..." : "Delete"}
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={saving || deleting}
                onClick={onClose}
                className="royal-glass-btn rounded-lg px-4 py-2 text-sm font-medium text-secondary hover:text-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || deleting}
                className="royal-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save entry"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
