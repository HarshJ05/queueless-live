import { NextResponse } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { placeOrder } from "@/lib/booking";
import { myOrders } from "@/lib/queries";

const Body = z.object({
  slotStart: z.string(),
  items: z.array(z.object({ menuItemId: z.string().uuid(), qty: z.number().int() })).min(1, "Your cart is empty."),
  note: z.string().max(140, "Keep the note under 140 characters.").optional(),
});

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const s = await requireRole("STUDENT", "ADMIN");
  return NextResponse.json(await myOrders(s.id));
});

export const POST = handle(async (req: Request) => {
  const s = await requireRole("STUDENT", "ADMIN");
  const b = Body.parse(await req.json());
  const order = await placeOrder(s.id, b.slotStart, b.items, b.note);
  return NextResponse.json(order, { status: 201 });
});
