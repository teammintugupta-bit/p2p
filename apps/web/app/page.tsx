"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import TopBar from "./components/TopBar";
import Hero from "./components/Hero";
import TrustStrip from "./components/TrustStrip";
import MarketStats from "./components/MarketStats";
import RateCard from "./components/RateCard";
import TradeDesk from "./components/TradeDesk";
import WalletModal from "./components/WalletModal";
import KycWizard from "./components/KycWizard";
import Footer from "./components/Footer";
import type { KycStep } from "@/lib/rates";

type KycState = {
  status: "none" | "verified";
  step: KycStep;
  provider?: "zkpassport";
  uniqueIdentifier?: string;
};

type Wallet = { balanceUsdc: string; depositAddress: string | null };

export default function HomePage() {
  const { data: session, status: authStatus } = useSession();
  const signedIn = authStatus === "authenticated";

  const [kyc, setKyc] = useState<KycState>({ status: "none", step: "not_started" });
  const [kycModalOpen, setKycModalOpen] = useState(false);
  const [wallet, setWallet] = useState<Wallet>({ balanceUsdc: "0", depositAddress: null });
  const [deposit, setDeposit] = useState<{
    address: string;
    networks: { asset: string; label: string }[];
  } | null>(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);

  const loadKyc = () => fetch("/api/kyc").then((r) => r.json()).then((d) => setKyc(d.kyc));

  const loadWallet = () =>
    fetch("/api/wallet")
      .then((r) => r.json())
      .then((d) => {
        setWallet(d.wallet);
        setDeposit(d.deposit);
      });

  useEffect(() => {
    if (!signedIn) return;
    loadKyc();
    loadWallet();
  }, [signedIn]);

  useEffect(() => {
    if (!kycModalOpen) return;
    const interval = setInterval(loadKyc, 1200);
    return () => clearInterval(interval);
  }, [kycModalOpen]);

  const walletBalance = Number(wallet.balanceUsdc || 0);

  return (
    <div className="app-shell">
      <TopBar
        signedIn={signedIn}
        userEmail={session?.user?.email ?? null}
        kycStatus={kyc.status}
        onKycClick={() => setKycModalOpen(true)}
        walletBalance={walletBalance}
        onWalletClick={() => setWalletModalOpen(true)}
      />

      <Hero />
      <TrustStrip />

      <div id="rates">
        <MarketStats mid={98.88} />
      </div>

      <div className="main-grid" id="trade">
        <RateCard />
        <TradeDesk
          signedIn={signedIn}
          verified={kyc.status === "verified"}
          walletBalance={walletBalance}
          onRequireKyc={() => setKycModalOpen(true)}
          onWalletUpdate={loadWallet}
        />
      </div>

      {kycModalOpen && <KycWizard kyc={kyc} onUpdate={setKyc} onClose={() => setKycModalOpen(false)} />}

      {walletModalOpen && (
        <WalletModal
          wallet={wallet}
          deposit={deposit}
          onUpdate={setWallet}
          onClose={() => setWalletModalOpen(false)}
        />
      )}

      <Footer />
    </div>
  );
}
