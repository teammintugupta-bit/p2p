"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setBusy(false);
      setError(d.error ?? "Couldn't create account");
      return;
    }
    const signed = await signIn("credentials", { email, password, redirect: false });
    setBusy(false);
    if (signed?.error) return setError("Account created — sign in below.");
    router.push("/");
    router.refresh();
  };

  return (
    <div className="panel" style={{ maxWidth: 380, margin: "80px auto" }}>
      <div className="panel-title"><span>Create your account</span></div>
      <form onSubmit={submit}>
        <div className="form-field">
          <label><span>Email</span></label>
          <div className="input-wrap">
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </div>
        <div className="form-field">
          <label><span>Password</span><span>min 8 characters</span></label>
          <div className="input-wrap">
            <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        </div>
        {error && <div style={{ color: "var(--red)", fontSize: 12, marginBottom: 10 }}>{error}</div>}
        <button className="btn-primary" style={{ width: "100%", padding: 12 }} disabled={busy} type="submit">
          {busy ? "Creating…" : "Create account"}
        </button>
      </form>
      <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 14, textAlign: "center" }}>
        Already have an account? <a href="/login" style={{ color: "var(--text)" }}>Sign in</a>
      </div>
    </div>
  );
}
