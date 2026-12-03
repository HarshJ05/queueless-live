import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { handle } from "@/lib/api";
import { HttpError, requireRole } from "@/lib/auth";

const Body = z.object({ available: z.boolean() });

/** Vendor marks an item sold out / back in stock. */
export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  await requireRole("VENDOR", "ADMIN");
  const { id } = await ctx.params;
  const b = Body.parse(await req.json());
  const r = await sql`UPDATE menu_items SET available = ${b.available} WHERE id = ${id}::uuid RETURNING id`;
  if (!r.length) throw new HttpError(404, "Item not found.");
  return NextResponse.json({ ok: true });
});
