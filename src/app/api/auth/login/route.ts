import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { handle } from "@/lib/api";
import { checkPassword, HttpError, Role, startSession } from "@/lib/auth";

const Body = z.object({ email: z.string().trim().toLowerCase().email("Please enter a valid email."), password: z.string().min(1) });

export const POST = handle(async (req: Request) => {
  const b = Body.parse(await req.json());
  const [u] = await sql<{ id: string; name: string; role: Role; passwordHash: string }[]>`
    SELECT id, name, role, password_hash FROM users WHERE email = ${b.email}`;
  // same message for "no such user" and "wrong password", so emails can't be probed
  if (!u || !(await checkPassword(b.password, u.passwordHash))) throw new HttpError(401, "Email or password is incorrect.");
  await startSession({ id: u.id, name: u.name, role: u.role });
  return NextResponse.json({ role: u.role });
});
