import { createPublicClient, http, parseAbiItem, getAddress, decodeEventLog, type Hash } from "viem";
import { base, bsc } from "viem/chains";

// Real, read-only on-chain verification for deposits. No private key is
// ever used here — this only *reads* the chain via a public RPC to confirm
// a transaction the user already sent actually moved real stablecoin to
// the desk's real receiving wallet, before any internal balance is
// credited. Supports two networks/assets:
//   - USDC on Base (6 decimals)
//   - USDT (BEP-20) on BNB Smart Chain (18 decimals — BSC's bridged USDT,
//     unlike Ethereum's 6-decimal USDT)

export type DepositAsset = "base-usdc" | "bsc-usdt";

const TOKEN_CONTRACTS: Record<DepositAsset, `0x${string}`> = {
  "base-usdc": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", // native USDC, Base mainnet
  "bsc-usdt": "0x55d398326f99059fF775485246999027B3197955", // Binance-Peg USDT, BSC mainnet
};

const TOKEN_DECIMALS: Record<DepositAsset, number> = {
  "base-usdc": 6,
  "bsc-usdt": 18,
};

const TRANSFER_EVENT = parseAbiItem(
  "event Transfer(address indexed from, address indexed to, uint256 value)"
);

function clientFor(asset: DepositAsset) {
  if (asset === "bsc-usdt") {
    return createPublicClient({ chain: bsc, transport: http(process.env.BSC_RPC_URL || "https://bsc-dataseed.binance.org") });
  }
  return createPublicClient({ chain: base, transport: http(process.env.BASE_RPC_URL || "https://mainnet.base.org") });
}

export type DepositVerification =
  | { verified: true; amount: string; fromAddress: string }
  | { verified: false; reason: string };

/** Re-derives a deposit from the chain itself — never trust a client-supplied
 *  amount. Returns verified:false for anything that doesn't exactly match a
 *  transfer of the expected token to `expectedRecipient`. */
export async function verifyStablecoinDeposit(
  asset: DepositAsset,
  txHash: string,
  expectedRecipient: string
): Promise<DepositVerification> {
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
    return { verified: false, reason: "That doesn't look like a transaction hash" };
  }

  const client = clientFor(asset);
  const tokenAddress = TOKEN_CONTRACTS[asset];
  const decimals = TOKEN_DECIMALS[asset];

  let receipt;
  try {
    receipt = await client.getTransactionReceipt({ hash: txHash as Hash });
  } catch {
    return { verified: false, reason: "Transaction not found on-chain (yet) — try again in a minute" };
  }

  if (receipt.status !== "success") {
    return { verified: false, reason: "That transaction failed on-chain" };
  }

  const recipient = getAddress(expectedRecipient);

  // Decode every matching-token Transfer log in this tx and look for one
  // paying the desk's address — a single transaction can carry multiple
  // transfers (e.g. a router/aggregator swap).
  for (const log of receipt.logs) {
    if (getAddress(log.address) !== getAddress(tokenAddress)) continue;
    try {
      const decoded = decodeEventLog({ abi: [TRANSFER_EVENT], data: log.data, topics: log.topics });
      const to = decoded.args.to as string;
      const from = decoded.args.from as string;
      const value = decoded.args.value as bigint;
      if (getAddress(to) === recipient) {
        const amount = (Number(value) / 10 ** decimals).toFixed(6);
        return { verified: true, amount, fromAddress: from };
      }
    } catch {
      continue;
    }
  }

  return {
    verified: false,
    reason: `No matching transfer to the desk's address was found in that transaction`,
  };
}
