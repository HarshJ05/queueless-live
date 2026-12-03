"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

const HOME: Record<string, string> = { STUDENT: "/", VENDOR: "/vendor", ADMIN: "/admin" };
const DEMO = [
  ["Student", "student@queueless.demo"],
  ["Counter", "vendor@queueless.demo"],
  ["Admin", "admin@queueless.demo"],
] as const;

export function AuthForm({ mode, next }: { mode: "login" | "signup"; next?: string }) {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(body: typeof form, m = mode) {
    setBusy(true); setError(null);
    try {
      const r = await api<{ role: string }>(`/api/auth/${m}`, { body });
      const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : HOME[r.role] ?? "/";
      router.push(dest);
      router.refresh();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="panel auth">
      <h1 style={{ fontSize: 24 }}>{mode === "login" ? "Sign in" : "Create your account"}</h1>
      <p className="lede" style={{ marginBottom: 20 }}>{mode === "login" ? "Welcome back. Lunch is waiting." : "Takes ten seconds. You'll be ordering right after."}</p>
      <form onSubmit={(e) => { e.preventDefault(); submit(form); }}>
        {mode === "signup" && <label className="field"><span>Name</span><input className="input" value={form.name} onChange={set("name")} autoComplete="name" required /></label>}
        <label className="field"><span>Email</span><input className="input" type="email" value={form.email} onChange={set("email")} autoComplete="email" required /></label>
        <label className="field"><span>Password</span><input className="input" type="password" value={form.password} onChange={set("password")}
          autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "signup" ? 8 : 1} required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn block" disabled={busy} style={{ marginTop: 8 }}>{busy ? "One moment…" : mode === "login" ? "Sign in" : "Create account"}</button>
      </form>
      <p className="muted" style={{ marginTop: 14 }}>
        {mode === "login" ? <>New here? <Link href="/signup">Create an account</Link></> : <>Already have one? <Link href="/login">Sign in</Link></>}
      </p>
      <div className="demo-accounts">
        <p>Just looking around? Use a demo account (password <span className="mono">demo1234</span>):</p>
        <div className="demo-row">
          {DEMO.map(([label, email]) => (
            <button key={email} className="btn sm ghost" disabled={busy} onClick={() => submit({ name: "", email, password: "demo1234" }, "login")}>{label}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
