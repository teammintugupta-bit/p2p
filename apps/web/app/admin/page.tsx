"use client";

import { useEffect, useState } from "react";
import { useSession, signIn } from "next-auth/react";

type Trade = {
  id: string;
  userId: string;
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
  payoutReference?: string | null;
  createdAt: string;
};

type UserRow = {
  id: string;
  email: string;
  createdAt: string;
  walletBalance: string | null;
  kycStatus: "none" | "verified" | null;
  kycProvider: string | null;
};

type DepositRow = {
  deposit: {
    id: string;
    asset: "base-usdc" | "bsc-usdt";
    txHash: string;
    amount: string | null;
    fromAddress: string | null;
    status: "pending" | "verified" | "failed";
    failureReason: string | null;
    createdAt: string;
  };
  userEmail: string;
};

export default function AdminPage() {
  const { data: session, status } = useSession();
  const [trades, setTrades] = useState<{ trade: Trade; userEmail: string }[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [deposits, setDeposits] = useState<DepositRow[]>([]);
  const [forbidden, setForbidden] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refNotes, setRefNotes] = useState<Record<string, string>>({});

  const load = async () => {
    const res = await fetch("/api/admin/trades");
    if (res.status === 401 || res.status === 403) {
      setForbidden(true);
      return;
    }
    const d = await res.json();
    setTrades(d.trades);
    setUsers(d.users);
    setDeposits(d.deposits);
    setForbidden(false);
  };

  useEffect(() => {
    if (status === "authenticated") load();
  }, [status]);

  const act = async (tradeId: string, action: "complete" | "cancel") => {
    setBusyId(tradeId);
    await fetch("/api/admin/trades", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tradeId, action, payoutReference: refNotes[tradeId] }),
    });
    setBusyId(null);
    load();
  };

  if (status === "loading") {
    return <div style={{ padding: 40, fontFamily: "var(--mono, monospace)" }}>Loading…</div>;
  }

  if (status !== "authenticated" || forbidden) {
    return (
      <div style={{ maxWidth: 400, margin: "80px auto", padding: 24, fontFamily: "var(--mono, monospace)" }}>
        <h1 style={{ fontSize: 16, marginBottom: 8 }}>P2P Swap — Desk admin</h1>
        <p style={{ fontSize: 12, color: "#888", marginBottom: 16 }}>
          {status !== "authenticated"
            ? "Sign in with an admin-flagged account to continue."
            : "Your account isn't flagged as an admin (users.is_admin in the database)."}
        </p>
        {status !== "authenticated" && (
          <a href="/login" style={{ color: "#0af" }}>
            Sign in →
          </a>
        )}
      </div>
    );
  }

  const actionable = trades.filter((t) => t.trade.status === "awaiting_payment" || t.trade.status === "processing");
  const history = trades.filter((t) => t.trade.status === "completed" || t.trade.status === "cancelled");

  return (
    <div style={{ maxWidth: 1000, margin: "0 auto", padding: "32px 20px", fontFamily: "var(--mono, monospace)" }}>
      <h1 style={{ fontSize: 18, marginBottom: 4 }}>P2P Swap — Desk admin</h1>
      <p style={{ fontSize: 12, color: "#888", marginBottom: 24 }}>
        Signed in as {session?.user?.email} (admin) · {users.length} users · {trades.length} orders
      </p>

      <h2 style={{ fontSize: 14, marginBottom: 10 }}>Needs action ({actionable.length})</h2>
      {actionable.length === 0 && <p style={{ fontSize: 12, color: "#888", marginBottom: 20 }}>Nothing pending.</p>}
      {actionable.map(({ trade: t, userEmail }) => (
        <div key={t.id} style={{ border: "1px solid #333", borderRadius: 8, padding: 14, marginBottom: 10, fontSize: 12.5 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <strong>
              {t.kind === "buy" ? "Buyer is sending you" : "You owe seller"} ₹
              {Number(t.fiatAmount).toLocaleString("en-IN")} via {t.method}
            </strong>
            <span style={{ color: "#888" }}>{new Date(t.createdAt).toLocaleString()}</span>
          </div>
          <div style={{ color: "#888", marginBottom: 8 }}>
            {userEmail} · {t.tokenAmount} USDC @ ₹{t.rate} · status: {t.status} · kind: {t.kind} · id: {t.id.slice(0, 8)}
          </div>
          {t.kind === "sell" && t.payoutDetails && (
            <div style={{ color: "#aaa", marginBottom: 10 }}>
              Pay out to: {t.payoutDetails.upiId ?? ""}
              {t.payoutDetails.accountNumber ? `A/C ${t.payoutDetails.accountNumber} IFSC ${t.payoutDetails.ifsc}` : ""}
              {t.payoutDetails.holderName ? ` (${t.payoutDetails.holderName})` : ""}
              {t.payoutDetails.phone ? ` · ${t.payoutDetails.phone}` : ""}
            </div>
          )}
          {t.kind === "sell" && (
            <input
              placeholder="UTR / bank reference once sent"
              value={refNotes[t.id] ?? ""}
              onChange={(e) => setRefNotes((s) => ({ ...s, [t.id]: e.target.value }))}
              style={{ width: "100%", padding: 6, marginBottom: 8, fontFamily: "inherit", fontSize: 12 }}
            />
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

      <h2 style={{ fontSize: 14, margin: "24px 0 10px" }}>On-chain deposits ({deposits.length})</h2>
      {deposits.map(({ deposit: d, userEmail }) => (
        <div key={d.id} style={{ fontSize: 11.5, color: d.status === "verified" ? "#8c8" : d.status === "failed" ? "#c88" : "#888", marginBottom: 4 }}>
          [{d.status}] {userEmail} · {d.asset} · {d.amount ?? "?"} · tx {d.txHash.slice(0, 14)}… · from{" "}
          {d.fromAddress?.slice(0, 10) ?? "?"}… · {new Date(d.createdAt).toLocaleString()}
          {d.failureReason ? ` — ${d.failureReason}` : ""}
        </div>
      ))}

      <h2 style={{ fontSize: 14, margin: "24px 0 10px" }}>Users ({users.length})</h2>
      {users.map((u) => (
        <div key={u.id} style={{ fontSize: 11.5, color: "#aaa", marginBottom: 4 }}>
          {u.email} · wallet {Number(u.walletBalance ?? 0).toFixed(2)} USDC · KYC: {u.kycStatus ?? "none"}
          {u.kycProvider ? ` (${u.kycProvider})` : ""} · joined {new Date(u.createdAt).toLocaleDateString()}
        </div>
      ))}

      <h2 style={{ fontSize: 14, margin: "24px 0 10px" }}>Order history ({history.length})</h2>
      {history.map(({ trade: t, userEmail }) => (
        <div key={t.id} style={{ fontSize: 12, color: "#888", marginBottom: 4 }}>
          [{t.status}] {userEmail} · {t.kind} {t.tokenAmount} USDC / ₹{t.fiatAmount} via {t.method}
          {t.payoutReference ? ` · ref: ${t.payoutReference}` : ""} — {new Date(t.createdAt).toLocaleString()}
        </div>
      ))}
    </div>
  );
}
