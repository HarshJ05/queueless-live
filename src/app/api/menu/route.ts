import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { handle } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const items = await sql`SELECT id, name, description, category, price_paise, prep_minutes, veg, available
                          FROM menu_items ORDER BY sort_order`;
  return NextResponse.json(items);
});
