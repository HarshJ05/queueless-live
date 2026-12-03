import { NextResponse } from "next/server";
import { handle } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { adminStats } from "@/lib/stats";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  await requireRole("ADMIN");
  return NextResponse.json(await adminStats());
});
