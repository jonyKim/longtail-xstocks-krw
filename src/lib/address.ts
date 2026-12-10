// Shape check for a Solana address (base58, 32-44 chars). Shared by server and client.
export const isSolAddress = (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s);
