import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";
import bcrypt from "bcryptjs";

export type Role = "STUDENT" | "VENDOR" | "ADMIN";
export type Session = { id: string; name: string; role: Role };

const COOKIE = "ql_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

/** Signing key: AUTH_SECRET if set, otherwise derived from the (secret) database URL. */
function key(): Uint8Array {
  const base = process.env.AUTH_SECRET || process.env.DATABASE_URL;
  if (!base) throw new Error("AUTH_SECRET or DATABASE_URL must be set");
  return createHash("sha256").update("queueless-live:" + base).digest();
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 10);
export const checkPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export async function startSession(s: Session) {
  const token = await new SignJWT({ name: s.name, role: s.role })
    .setProtectedHeader({ alg: "HS256" }).setSubject(s.id).setIssuedAt().setExpirationTime(`${MAX_AGE}s`).sign(key());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: MAX_AGE });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    return { id: payload.sub as string, name: payload.name as string, role: payload.role as Role };
  } catch {
    return null;
  }
}

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function requireRole(...roles: Role[]): Promise<Session> {
  const s = await getSession();
  if (!s) throw new HttpError(401, "Please sign in first.");
  if (roles.length && !roles.includes(s.role)) throw new HttpError(403, "You don't have access to this.");
  return s;
}
