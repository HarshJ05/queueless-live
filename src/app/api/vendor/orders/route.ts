import { NextResponse } from "next/server";
import { handle } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { boardOrders } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  await requireRole("VENDOR", "ADMIN");
  return NextResponse.json(await boardOrders());
});
