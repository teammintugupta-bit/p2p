// Shared between the client verify button and the server verifier. Only
// constants that are safe to ship to the browser live here — the actual
// query (what we require the proof to prove) is rebuilt from scratch on
// the server in app/api/zkpassport/verify/route.ts and never trusted from
// the client, per ZKPassport's own guidance.

export const ZKPASSPORT_DOMAIN = "p2p-swap.vercel.app";
export const ZKPASSPORT_SCOPE = "p2p-swap-kyc";
export const ZKPASSPORT_SESSION_COOKIE = "zkp_kyc_session";
