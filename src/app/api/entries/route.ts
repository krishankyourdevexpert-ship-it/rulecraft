import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getOverviewStats,
  isValidCategory,
  listEntries,
  searchEntries,
  upsertEntry,
} from "@/lib/standards";
import { CATEGORIES, PRIORITIES } from "@/lib/types";

const UpsertSchema = z.object({
  category: z.enum(CATEGORIES),
  slug: z.string().min(1).max(80),
  title: z.string().min(1).max(160),
  description: z.string().max(400).default(""),
  tags: z.array(z.string()).optional().default([]),
  appliesTo: z.array(z.string()).optional().default(["all"]),
  priority: z.enum(PRIORITIES).optional().default("normal"),
  enabled: z.boolean().optional().default(true),
  alwaysOn: z.boolean().optional().default(false),
  content: z.string().min(1),
});

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const categoryParam = searchParams.get("category");
    const queryParam = searchParams.get("q");

    let category: (typeof CATEGORIES)[number] | undefined;
    if (categoryParam) {
      if (!isValidCategory(categoryParam)) {
        return NextResponse.json({ error: `Invalid category: ${categoryParam}` }, { status: 400 });
      }
      category = categoryParam;
    }

    const [entries, stats] = await Promise.all([
      queryParam ? searchEntries(queryParam, category) : listEntries({ category }),
      getOverviewStats(),
    ]);

    return NextResponse.json({ entries, stats });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load entries" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = UpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
        { status: 400 }
      );
    }

    const entry = await upsertEntry(parsed.data);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save entry" },
      { status: 400 }
    );
  }
}
