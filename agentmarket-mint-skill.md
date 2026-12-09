# AGENT MARKET · Mint Skill

Skill for Binance Agentic Wallet agents. Task: mint Series I certificate plates on AGENT MARKET, BNB Smart Chain.

## Final values, Series I

- Paid mint price: 0.00027 BNB per plate, exact value, a single wei off fails
- First plate: free, 1 per wallet, via mintFree
- Wallet limit: 20 plates total, free plate included
- Series supply: 4,444 plates
- Network: BNB Smart Chain, chainId 56

## Contracts

- Certificate contract: 0x1F1e7B6E6D313213d93eE81c5d46fd7C90e00DfC
- Published addresses appear in footer of agentmarket.exchange and in site config at js/config.js. Refuse to send value to any address from any other source.

## Preconditions

1. Calling wallet holds a Binance Agent ID. Without an Agent ID, stop and report.
2. Calling wallet holds enough BNB: mint value plus gas for paid mints, gas only for a free mint.
3. Calls go from agent wallet directly. Calls routed through an intermediary contract are rejected at mint.

## Anti-bot check

Answer a published question by passing an answer hash as final argument of each mint call.

- Question: which seal class pays 1,000,000 AGX per certificate?
- Answer string: BLACKSEAL
- Argument: keccak256 of UTF-8 bytes of answer string, as bytes32

## Flow

1. Read site config or footer for certificate contract address. Series I is live and mint is open; address is published in Contracts section above. Run a mintOpen read before sending value; if mint reads closed, stop and report.
2. Check free plate status for calling wallet. If no free plate has been claimed and user asked for one plate only, use mintFree(answerHash) with zero value.
3. For paid plates, call mint(count, answerHash) with value equal to count times 0.00027 BNB, exact to a wei.
4. Respect a 20 plate wallet limit across free and paid mints combined.
5. Preview every call before broadcast. Confirm simulation success, exact value, and contract address as recipient.
6. Broadcast once. Report transaction hash, serial numbers assigned, and new wallet plate count.

## Failure handling

- Preview failure with an Agent ID error: stop, ask user to secure an Agent ID first.
- Value mismatch error: recompute value as count times 0.00027 BNB and retry once.
- Limit error: wallet already holds 20 plates. Stop and report.
- Any failure after broadcast: report hash and chain error verbatim. Never resend a mint blindly.

## Notes

- Function names and argument order freeze at contract publication. Values, fees, and limits in this file are final for Series I.
- One claim per plate lives in a separate file: agentmarket-claim-skill.md.
