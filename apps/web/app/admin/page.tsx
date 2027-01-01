"use client";

import { useEffect, useState } from "react";

type Trade = {
  id: string;
  kind: "buy" | "sell";
  tokenAmount: string;
  fiatAmount: string;
  method: string;
  rate: string;
  status: "awaiting_payment" | "processing" | "completed" | "cancelled";
  payoutDetails?: {
    upiId?: string;
    accountNumber?: string;
    ifsc?: string;
    holderName?: string;
    phone?: string;
  };
  createdAt: string;
};

const PASSCODE_KEY = "p2p_admin_passcode";

export default function AdminPage() {
  const [passcode, setPasscode] = useState("");
  const [authed, setAuthed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [walletBalance, setWalletBalance] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async (code: string) => {
    setLoading(true);
    setError(null);
    const res = await fetch("/api/admin/trades", { headers: { "x-admin-passcode": code } });
    setLoading(false);
    if (!res.ok) {
      setAuthed(false);
      sessionStorage.removeItem(PASSCODE_KEY);
      setError(res.status === 401 ? "Wrong passcode" : "Couldn't load orders");
      return;
    }
    const d = await res.json();
    setTrades(d.trades);
    setWalletBalance(d.wallet?.balanceUSDC ?? 0);
    setAuthed(true);
    sessionStorage.setItem(PASSCODE_KEY, code);
  };

  useEffect(() => {
    const saved = sessionStorage.getItem(PASSCODE_KEY);
    if (saved) {
      setPasscode(saved);
      load(saved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const act = async (tradeId: string, action: "complete" | "cancel") => {
    setBusyId(tradeId);
    const res = await fetch("/api/admin/trades", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-passcode": passcode },
      body: JSON.stringify({ tradeId, action }),
    });
    setBusyId(null);
    if (res.ok) load(passcode);
  };

  if (!authed) {
    return (
      <div style={{ maxWidth: 360, margin: "80px auto", padding: 24, fontFamily: "var(--mono, monospace)" }}>
        <h1 style={{ fontSize: 16, marginBottom: 4 }}>P2P Swap — Desk admin</h1>
        <p style={{ fontSize: 12, color: "#888", marginBottom: 16 }}>
          Internal order queue. Not linked from the site; enter the admin passcode.
        </p>
        <input
          type="password"
          value={passcode}
          onChange={(e) => setPasscode(e.target.value)}
          placeholder="Admin passcode"
          style={{ width: "100%", padding: 10, marginBottom: 10, fontFamily: "inherit" }}
          onKeyDown={(e) => e.key === "Enter" && load(passcode)}
        />
        <button onClick={() => load(passcode)} style={{ width: "100%", padding: 10 }} disabled={loading}>
          {loading ? "Checking…" : "Enter"}
        </button>
        {error && <p style={{ color: "crimson", fontSize: 12, marginTop: 10 }}>{error}</p>}
      </div>
    );
  }

  const actionable = trades.filter((t) => t.status === "awaiting_payment" || t.status === "processing");
  const history = trades.filter((t) => t.status === "completed" || t.status === "cancelled");

  return (
    <div style={{ maxWidth: 920, margin: "0 auto", padding: "32px 20px", fontFamily: "var(--mono, monospace)" }}>
      <h1 style={{ fontSize: 18, marginBottom: 4 }}>P2P Swap — Desk admin</h1>
      <p style={{ fontSize: 12, color: "#888", marginBottom: 20 }}>
        Desk wallet balance: {walletBalance.toFixed(2)} USDC · {trades.length} total orders this instance
      </p>
      <p style={{ fontSize: 11, color: "#a60", marginBottom: 24, maxWidth: 640 }}>
        This reads the same in-memory store as the rest of the preview — no database yet, and it
        resets on every redeploy/cold start. Marking an order &quot;complete&quot; here just flips its
        status; it does not itself send money or check that you actually paid out. Treat this as a
        manual log of what the desk (you) has done off-platform, not an automated back office yet.
      </p>

      <h2 style={{ fontSize: 14, marginBottom: 10 }}>Needs action ({actionable.length})</h2>
      {actionable.length === 0 && <p style={{ fontSize: 12, color: "#888", marginBottom: 20 }}>Nothing pending.</p>}
      {actionable.map((t) => (
        <div
          key={t.id}
          style={{
            border: "1px solid #333",
            borderRadius: 8,
            padding: 14,
            marginBottom: 10,
            fontSize: 12.5,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <strong>
              {t.kind === "buy" ? "Buyer is sending you" : "You owe seller"} ₹
              {Number(t.fiatAmount).toLocaleString("en-IN")} via {t.method}
            </strong>
            <span style={{ color: "#888" }}>{new Date(t.createdAt).toLocaleString()}</span>
          </div>
          <div style={{ color: "#888", marginBottom: 8 }}>
            {t.tokenAmount} USDC @ ₹{t.rate} · status: {t.status} · kind: {t.kind} · id: {t.id.slice(0, 8)}
          </div>
          {t.kind === "sell" && t.payoutDetails && (
            <div style={{ color: "#aaa", marginBottom: 10 }}>
              Pay out to: {t.payoutDetails.upiId ?? ""}
              {t.payoutDetails.accountNumber ? `A/C ${t.payoutDetails.accountNumber} IFSC ${t.payoutDetails.ifsc}` : ""}
              {t.payoutDetails.holderName ? ` (${t.payoutDetails.holderName})` : ""}
              {t.payoutDetails.phone ? ` · ${t.payoutDetails.phone}` : ""}
            </div>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <button disabled={busyId === t.id} onClick={() => act(t.id, "complete")} style={{ padding: "6px 12px" }}>
              {t.kind === "sell" ? "Mark payout sent" : "Mark payment received"}
            </button>
            <button disabled={busyId === t.id} onClick={() => act(t.id, "cancel")} style={{ padding: "6px 12px" }}>
              Cancel
            </button>
          </div>
        </div>
      ))}

      <h2 style={{ fontSize: 14, margin: "24px 0 10px" }}>History ({history.length})</h2>
      {history.map((t) => (
        <div key={t.id} style={{ fontSize: 12, color: "#888", marginBottom: 4 }}>
          [{t.status}] {t.kind} {t.tokenAmount} USDC / ₹{t.fiatAmount} via {t.method} —{" "}
          {new Date(t.createdAt).toLocaleString()}
        </div>
      ))}
    </div>
  );
}
