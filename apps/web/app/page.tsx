"use client";

import { useEffect, useState } from "react";
import TopBar from "./components/TopBar";
import MarketStats from "./components/MarketStats";
import OrderBookPanel from "./components/OrderBookPanel";
import OrderForm from "./components/OrderForm";
import KycWizard from "./components/KycWizard";
import Footer from "./components/Footer";
import type { KycStep } from "@/lib/demo-store";

type Order = {
  id: string;
  side: "buy" | "sell";
  tokenSymbol: string;
  tokenAmount: string;
  fiatAmount: string;
  pricePerToken: string;
  paymentMethods: string[];
  makerName: string;
  makerTrustScore: number;
  completedTrades: number;
};

type KycState = {
  status: "none" | "pending" | "verified";
  step: KycStep;
  documentType?: string;
  documentFileName?: string;
  livenessPassed?: boolean;
};

export default function HomePage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [kyc, setKyc] = useState<KycState>({ status: "none", step: "not_started" });
  const [kycModalOpen, setKycModalOpen] = useState(false);

  const loadOrders = () =>
    fetch("/api/demo/orders").then((r) => r.json()).then((d) => setOrders(d.orders));

  const loadKyc = () =>
    fetch("/api/demo/kyc").then((r) => r.json()).then((d) => setKyc(d.kyc));

  useEffect(() => {
    loadOrders();
    loadKyc();
  }, []);

  useEffect(() => {
    if (!kycModalOpen) return;
    const interval = setInterval(loadKyc, 1200);
    return () => clearInterval(interval);
  }, [kycModalOpen]);

  const asks = orders.filter((o) => o.side === "sell");
  const bids = orders.filter((o) => o.side === "buy");
  const bestAsk = asks.length ? Math.min(...asks.map((o) => Number(o.pricePerToken))) : null;
  const bestBid = bids.length ? Math.max(...bids.map((o) => Number(o.pricePerToken))) : null;
  const mid = bestAsk && bestBid ? (bestAsk + bestBid) / 2 : null;

  return (
    <div className="app-shell">
      <TopBar kycStatus={kyc.status} onKycClick={() => setKycModalOpen(true)} />

      <div className="demo-banner">
        <strong>Demo preview</strong> — order book, market stats, and KYC
        wizard run on in-memory sample data and a simulated identity check.
        No wallet, escrow contract, real database, or ZK-KYC provider is
        connected yet. Data resets on redeploy.
      </div>

      <MarketStats mid={mid} />

      <div className="main-grid">
        <OrderBookPanel orders={orders} />
        <OrderForm
          verified={kyc.status === "verified"}
          onCreated={loadOrders}
          onRequireKyc={() => setKycModalOpen(true)}
        />
      </div>

      {kycModalOpen && (
        <KycWizard
          kyc={kyc}
          onUpdate={setKyc}
          onClose={() => setKycModalOpen(false)}
        />
      )}

      <Footer />
    </div>
  );
}
