import { NextResponse } from "next/server";
import { handle } from "@/lib/api";
import { slotAvailability } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const GET = handle(async () => NextResponse.json(await slotAvailability()));
