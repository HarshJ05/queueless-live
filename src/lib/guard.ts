import { redirect } from "next/navigation";
import { getSession, Role } from "./auth";

/** For server pages: send people to sign in, or home if their role can't see the page. */
export async function pageGuard(path: string, ...roles: Role[]) {
  const s = await getSession();
  if (!s) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (roles.length && !roles.includes(s.role)) redirect("/");
  return s;
}
