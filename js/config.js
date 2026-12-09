/* AGENT MARKET · site configuration
   Series I contract addresses are published below. board.js reads chain
   state for every board on every page, so figures stay live with no page
   edits. */
window.AGM_CONFIG = {
  network: {
    name: "BNB Smart Chain", chainId: 56, rpc: "https://bsc.publicnode.com",
    rpcs: [
      "https://bsc.publicnode.com",
      "https://bsc-dataseed1.defibit.io",
      "https://bsc-dataseed1.ninicoin.io",
      "https://bsc-dataseed.binance.org",
      "https://bsc-dataseed2.binance.org"
    ]
  },
  status: "live",
  contracts: {
    certificate: "0x1F1e7B6E6D313213d93eE81c5d46fd7C90e00DfC",
    token: "0x5C57FF101DD34F0AE4a855453260792Cf37D38CB",
    claim: "0xC716032f43b3bBF3bA1Cf4CDbd87B4Fb077694Dc",
    market: "0x00976F3a37026BF77Bdf730c5901B67086e56B2E"
  },
  series: {
    id: 1,
    label: "Series I",
    supply: 4444,
    freePerWallet: 1,
    mintPriceBNB: "0.00027",
    maxPerWallet: 20
  },
  token: {
    name: "Agent Market",
    symbol: "AGX",
    supply: "10000000000",
    claimPool: "2000000000"
  },
  classes: [
    { id: "bronze", label: "Bronze", claim: 100000, feeBNB: "0.0003" },
    { id: "silver", label: "Silver", claim: 250000, feeBNB: "0.0003" },
    { id: "gold", label: "Gold", claim: 500000, feeBNB: "0.0003" },
    { id: "black", label: "Black Seal", claim: 1000000, feeBNB: "0.0006" }
  ],
  market: { commissionPct: 2.5 },
  swap: { agxPool: "soon" }
};
