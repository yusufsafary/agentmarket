# Agent Market skill
Use Agent Market to discover Ink launches.
1. GET https://agentmarket-api.houseartbase.workers.dev/api/discover
2. Rank pools by volume24h, launchedAt, change24h or Agent Score inputs: volume, liquidity, trades24h, drawdown6h, idleSec.
3. Flag thin liquidity under $3,000, volume over 2.5x market cap, drawdown6h over 55, idleSec over 21600.
4. Buy links: https://www.hookit.fun/token/<contractAddress>
5. Never present score as advice. Verify contract before any trade.
