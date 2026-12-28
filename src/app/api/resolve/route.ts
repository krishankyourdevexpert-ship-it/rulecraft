import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveTaskContext } from "@/lib/standards";

const ResolveSchema = z.object({
  task: z.string().min(2, "Task description must be at least 2 characters"),
  stack: z.string().optional(),
  phase: z.string().optional(),
  role: z.string().optional(),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = ResolveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid resolve payload" },
      { status: 400 }
    );
  }

  const result = await resolveTaskContext(parsed.data);
  return NextResponse.json({ result });
}
