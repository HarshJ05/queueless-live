import Link from "next/link";
import { getSession } from "@/lib/auth";
import { NavLinks } from "./NavLinks";
import { LogoutButton } from "./LogoutButton";

export async function Header() {
  const s = await getSession();
  const links: [string, string][] = [["/", "Menu"]];
  if (s?.role === "STUDENT" || s?.role === "ADMIN") links.push(["/orders", "My orders"]);
  if (s?.role === "VENDOR" || s?.role === "ADMIN") links.push(["/vendor", "Counter"]);
  if (s?.role === "ADMIN") links.push(["/admin", "Insights"]);
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link href="/" className="wordmark">queueless <i>live</i></Link>
        <NavLinks links={links} />
        <div className="who">
          {s ? (
            <>
              <span className="name"><b>{s.name}</b> <span className="role-tag">{s.role.toLowerCase()}</span></span>
              <LogoutButton />
            </>
          ) : (
            <Link href="/login" className="btn sm ghost">Sign in</Link>
          )}
        </div>
      </div>
    </header>
  );
}
