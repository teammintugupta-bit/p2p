"use client";

import { useEffect, useState } from "react";
import TopBar from "./components/TopBar";
import Hero from "./components/Hero";
import TrustStrip from "./components/TrustStrip";
import MarketStats from "./components/MarketStats";
import RateCard from "./components/RateCard";
import TradeDesk from "./components/TradeDesk";
import WalletModal from "./components/WalletModal";
import KycWizard from "./components/KycWizard";
import Footer from "./components/Footer";
import type { KycStep } from "@/lib/demo-store";

type KycState = {
  status: "none" | "pending" | "verified";
  step: KycStep;
  documentType?: string;
  documentFileName?: string;
  livenessPassed?: boolean;
};

type Wallet = { balanceUSDC: number; depositAddress: string };

export default function HomePage() {
  const [kyc, setKyc] = useState<KycState>({ status: "none", step: "not_started" });
  const [kycModalOpen, setKycModalOpen] = useState(false);
  const [wallet, setWallet] = useState<Wallet>({ balanceUSDC: 0, depositAddress: "" });
  const [walletModalOpen, setWalletModalOpen] = useState(false);

  const loadKyc = () =>
    fetch("/api/demo/kyc").then((r) => r.json()).then((d) => setKyc(d.kyc));

  const loadWallet = () =>
    fetch("/api/demo/wallet").then((r) => r.json()).then((d) => setWallet(d.wallet));

  useEffect(() => {
    loadKyc();
    loadWallet();
  }, []);

  useEffect(() => {
    if (!kycModalOpen) return;
    const interval = setInterval(loadKyc, 1200);
    return () => clearInterval(interval);
  }, [kycModalOpen]);

  return (
    <div className="app-shell">
      <TopBar
        kycStatus={kyc.status}
        onKycClick={() => setKycModalOpen(true)}
        walletBalance={wallet.balanceUSDC}
        onWalletClick={() => setWalletModalOpen(true)}
      />

      <Hero />
      <TrustStrip />

      <div className="demo-banner">
        <strong>Demo preview</strong> — wallet balance, trades and KYC run on
        in-memory sample data and a simulated identity check. Every trade
        executes against the platform itself (no outside merchants). No real
        wallet, escrow contract, database, or ZK-KYC provider is connected
        yet. Data resets on redeploy.
      </div>

      <div id="rates">
        <MarketStats mid={98.88} />
      </div>

      <div className="main-grid" id="trade">
        <RateCard />
        <TradeDesk
          verified={kyc.status === "verified"}
          walletBalance={wallet.balanceUSDC}
          onRequireKyc={() => setKycModalOpen(true)}
          onWalletUpdate={loadWallet}
        />
      </div>

      {kycModalOpen && (
        <KycWizard
          kyc={kyc}
          onUpdate={setKyc}
          onClose={() => setKycModalOpen(false)}
        />
      )}

      {walletModalOpen && (
        <WalletModal
          wallet={wallet}
          onUpdate={setWallet}
          onClose={() => setWalletModalOpen(false)}
        />
      )}

      <Footer />
    </div>
  );
}
