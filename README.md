# P2P Swap — non-custodial fiat↔USDC P2P escrow

A P2P.me-style platform: users post buy/sell orders, a non-custodial smart
contract escrows the crypto leg, fiat moves off-chain between the two
parties directly, and a ZK-KYC credential gates who's allowed to trade.

## ⚠️ Before you launch anything publicly

Facilitating fiat↔crypto swaps between users is regulated as a money
services business / money transmitter in most jurisdictions (in India,
this overlaps FEMA, RBI guidance, and FIU-IND registration for VASPs).
**Get real legal counsel before taking this live.** Everything below is
the technical architecture only — it doesn't make the business compliant
by itself.

## 🖥️ Live demo preview

The deployed preview shows a working order book + simulated KYC flow on
**in-memory sample data only** — no real wallet, escrow contract, database,
or ZK-KYC provider connected. It exists so you can see the UI/UX without
needing real credentials wired up yet.

- `apps/web/app/page.tsx` + `apps/web/app/api/demo/*` — the demo, backed by
  `apps/web/lib/demo-store.ts` (resets on every redeploy)
- `apps/web/app/_reference-api/*` — the **real** production-intended routes
  (KYC-gated, written against the Drizzle schema + NextAuth) from the
  original architecture pass. They're kept here, just outside the routed
  `app/api` tree (Next.js ignores `_`-prefixed folders), because they
  reference `@/auth`, `@/lib/db`, and `@p2p-swap/db/schema` which don't
  exist yet in this repo. Once you wire up a real TiDB connection and
  NextAuth config, move these back into `app/api/` and delete the `demo/`
  routes.

## Structure

```
apps/
  web/                 Next.js 16 app (web UI + shared API layer)
    app/api/orders/     order book CRUD + matching
    app/api/escrow/     on-chain event webhook (indexer -> DB sync)
    app/api/kyc/        ZK-KYC session start + provider result webhook
    app/api/reputation/ public trust-score lookups
packages/
  contracts/            Solidity escrow contract (Foundry), targets Base
    src/P2PEscrow.sol
    test/P2PEscrow.t.sol
    script/Deploy.s.sol
  db/                   Drizzle schema additions (orders, escrow, kyc, reputation)
  mobile/               placeholder for the Expo/React Native app (phase 2)
```

## How a trade flows end to end

1. **KYC gate.** User completes ZK-KYC with the provider (`/api/kyc/start`
   kicks off a hosted verification session). Provider verifies identity
   on *their* side, then POSTs the pass/fail result + claims — never raw
   documents — to `/api/kyc/webhook`. Only then can the user create or
   match an order.
2. **Order posted.** Seller posts a sell order (`POST /api/orders`) —
   amount of USDC, fiat price, payment methods (UPI/IMPS/etc).
3. **Order matched.** Buyer matches it (`POST /api/orders/:id/match`),
   which creates an `escrow_transactions` row in `pending_lock` status.
4. **On-chain lock.** Seller's wallet calls `P2PEscrow.lock()` directly
   (client-side, via their wallet — the backend never holds funds). An
   indexer watching `TradeLocked` events posts to `/api/escrow/webhook`,
   flipping the DB row to `locked`.
5. **Fiat sent off-chain.** Buyer sends fiat via UPI/bank transfer,
   outside the platform, then calls `markFiatPaid()` on-chain (or we proxy
   this through a meta-tx if you want gas sponsorship).
6. **Release.** Seller confirms receipt and calls `release()`, which pays
   the buyer. If the seller disappears, the buyer can raise a dispute;
   if the buyer never pays, the seller reclaims after the timeout window.
7. **Reputation.** Once resolved, both sides get a `reputation_events` row,
   rolled up into `reputation_summary.trustScore` shown on future listings.

## ZK-KYC integration

The `/api/kyc/*` routes are written against the general issuer-credential
pattern used by providers like zkMe and Billions: a trusted issuer verifies
identity once, then issues a credential the user proves against via a ZK
circuit — your server only ever sees `{ kycPassed, jurisdiction, ... }`,
never a government ID. Swap the placeholder provider call in
`app/api/kyc/start/route.ts` for your chosen provider's actual SDK.

## What's NOT built yet (next steps)

- [ ] Wire `apps/web/lib/db.ts` to your actual TiDB connection + the
      Drizzle schema in `packages/db/src/schema.ts` (merge with your
      existing NextAuth tables)
- [ ] Chain indexer/listener (Alchemy Notify, QuickNode Streams, or a
      self-hosted `viem` `watchContractEvent` process) to drive
      `/api/escrow/webhook`
- [ ] Wallet connect UI (RainbowKit/wagmi or similar) for users to sign
      `lock`/`release`/`markFiatPaid` transactions
- [ ] Real ZK-KYC provider account + SDK integration
- [ ] Order book UI, trade chat, dispute flow screens
- [ ] Expo/React Native app (`packages/mobile`) once the web flow is
      validated end-to-end
- [ ] Security audit of `P2PEscrow.sol` before mainnet deployment with
      real funds — this is unaudited MVP code
