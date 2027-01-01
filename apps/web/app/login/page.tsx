"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await signIn("credentials", { email, password, redirect: false });
    setBusy(false);
    if (res?.error) return setError("Wrong email or password");
    router.push("/");
    router.refresh();
  };

  return (
    <div className="panel" style={{ maxWidth: 380, margin: "80px auto" }}>
      <div className="panel-title"><span>Sign in</span></div>
      <form onSubmit={submit}>
        <div className="form-field">
          <label><span>Email</span></label>
          <div className="input-wrap">
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </div>
        <div className="form-field">
          <label><span>Password</span></label>
          <div className="input-wrap">
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        </div>
        {error && <div style={{ color: "var(--red)", fontSize: 12, marginBottom: 10 }}>{error}</div>}
        <button className="btn-primary" style={{ width: "100%", padding: 12 }} disabled={busy} type="submit">
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 14, textAlign: "center" }}>
        New here? <a href="/signup" style={{ color: "var(--text)" }}>Create an account</a>
      </div>
    </div>
  );
}
