import { NextResponse } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/api";
import { HttpError, requireRole } from "@/lib/auth";
import { STATUSES } from "@/lib/orders";
import { getOrder, getOrderOwner, moveOrder } from "@/lib/queries";

type Ctx = { params: Promise<{ id: string }> };
const Body = z.object({ status: z.enum(STATUSES) });

export const dynamic = "force-dynamic";

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const s = await requireRole();
  const { id } = await ctx.params;
  const owner = await getOrderOwner(id);
  if (!owner || (owner !== s.id && s.role === "STUDENT")) throw new HttpError(404, "Order not found.");
  return NextResponse.json(await getOrder(id));
});

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const s = await requireRole();
  const { id } = await ctx.params;
  const b = Body.parse(await req.json());
  await moveOrder(id, b.status, s);
  return NextResponse.json(await getOrder(id));
});
