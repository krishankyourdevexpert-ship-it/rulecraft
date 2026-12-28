import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteEntry, getEntry, isValidCategory, upsertEntry } from "@/lib/standards";
import { PRIORITIES } from "@/lib/types";

const PatchSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  description: z.string().max(400).optional(),
  tags: z.array(z.string()).optional(),
  appliesTo: z.array(z.string()).optional(),
  priority: z.enum(PRIORITIES).optional(),
  enabled: z.boolean().optional(),
  alwaysOn: z.boolean().optional(),
  content: z.string().min(1).optional(),
});

type RouteContext = {
  params: Promise<{ category: string; slug: string }>;
};

export async function GET(_req: Request, context: RouteContext) {
  const { category, slug } = await context.params;
  if (!isValidCategory(category)) {
    return NextResponse.json({ error: `Invalid category: ${category}` }, { status: 400 });
  }
  const entry = await getEntry(category, slug);
  if (!entry) {
    return NextResponse.json({ error: "Entry not found" }, { status: 404 });
  }
  return NextResponse.json({ entry });
}

export async function PATCH(req: Request, context: RouteContext) {
  const { category, slug } = await context.params;
  if (!isValidCategory(category)) {
    return NextResponse.json({ error: `Invalid category: ${category}` }, { status: 400 });
  }

  const existing = await getEntry(category, slug);
  if (!existing) {
    return NextResponse.json({ error: "Entry not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
      { status: 400 }
    );
  }

  const updated = await upsertEntry({
    ...existing,
    ...parsed.data,
    category,
    slug,
  });

  return NextResponse.json({ entry: updated });
}

export async function DELETE(_req: Request, context: RouteContext) {
  const { category, slug } = await context.params;
  if (!isValidCategory(category)) {
    return NextResponse.json({ error: `Invalid category: ${category}` }, { status: 400 });
  }
  const deleted = await deleteEntry(category, slug);
  if (!deleted) {
    return NextResponse.json({ error: "Entry not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
