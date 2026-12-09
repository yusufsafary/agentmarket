/* AGENT MARKET · site configuration
   Contract addresses arrive at launch. Leave a value empty and every board
   on every page renders a placeholder instead of a number, so no figure on
   this site can look live before a contract exists. Drop an address in,
   reload, and board.js starts reading chain state with no page edits. */
window.AGM_CONFIG = {
  network: { name: "BNB Smart Chain", chainId: 56, rpc: "https://bsc-dataseed.binance.org" },
  status: "opens-soon",
  contracts: {
    certificate: "",
    token: "",
    claim: "",
    market: ""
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
