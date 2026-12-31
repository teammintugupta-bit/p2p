import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "P2P Swap — demo preview",
  description: "Non-custodial fiat↔USDC P2P escrow — architecture preview",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
