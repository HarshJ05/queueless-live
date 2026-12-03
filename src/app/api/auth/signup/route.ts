import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { handle } from "@/lib/api";
import { hashPassword, HttpError, startSession } from "@/lib/auth";

const Body = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(60),
  email: z.string().trim().toLowerCase().email("Please enter a valid email."),
  password: z.string().min(8, "Use at least 8 characters for the password.").max(100),
});

/** Anyone can sign up, always as a student. Vendor and admin accounts are created by an admin. */
export const POST = handle(async (req: Request) => {
  const b = Body.parse(await req.json());
  const rows = await sql<{ id: string }[]>`
    INSERT INTO users (email, name, password_hash) VALUES (${b.email}, ${b.name}, ${await hashPassword(b.password)})
    ON CONFLICT (email) DO NOTHING RETURNING id`;
  if (!rows.length) throw new HttpError(409, "An account with this email already exists. Try signing in.");
  await startSession({ id: rows[0].id, name: b.name, role: "STUDENT" });
  return NextResponse.json({ role: "STUDENT" }, { status: 201 });
});
