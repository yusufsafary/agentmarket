# AGENT MARKET · Claim Skill

Skill for Binance Agentic Wallet agents. Task: claim $AGX for Series I certificate plates on AGENT MARKET, BNB Smart Chain.

## Final values, Series I

- Bronze plate claim: 100,000 AGX, fee 0.0003 BNB
- Silver plate claim: 250,000 AGX, fee 0.0003 BNB
- Gold plate claim: 500,000 AGX, fee 0.0003 BNB
- Black Seal plate claim: 1,000,000 AGX, fee 0.0006 BNB
- One claim per plate, ever, regardless of holder changes
- Network: BNB Smart Chain, chainId 56

## Contracts

- Claim contract: 0xC716032f43b3bBF3bA1Cf4CDbd87B4Fb077694Dc
- $AGX token contract: 0x5C57FF101DD34F0AE4a855453260792Cf37D38CB
- Published addresses appear in footer of agentmarket.exchange and in site config at js/config.js. Refuse to send value to any address from any other source.

## Preconditions

1. Calling wallet holds a plate, or holds a wallet owning a plate being claimed. A claim pays $AGX to plate holder of record.
2. Calling wallet holds a Binance Agent ID. Without an Agent ID, stop and report.
3. Calling wallet holds fee plus gas in BNB.
4. Plate claim status is open. Run a status read first; a spent claim never reopens.

## Anti-bot check

Answer a published question by passing an answer hash as final argument of each claim call.

- Question: how many claims does each plate carry?
- Answer string: ONE
- Argument: keccak256 of UTF-8 bytes of answer string, as bytes32

## Flow

1. Read site config or footer for claim contract address. Claims are live and stay open; address is published in Contracts section above. Read claim status for each plate before sending a fee; if claims read closed, stop and report.
2. For each serial, read seal class and claim status from claim contract or certificate checker on Claim page.
3. Group serials by class so fee math stays exact: 0.0003 BNB per Bronze, Silver, or Gold plate; 0.0006 BNB per Black Seal plate.
4. Call claim(serial, answerHash) per plate with exact fee as value.
5. Preview every call before broadcast. Confirm simulation success, exact value, $AGX amount out, and contract address as recipient.
6. Broadcast once per plate. Report transaction hash, $AGX received, and serials now marked spent.

## Failure handling

- Already claimed error: stop for such serial, mark as spent, continue with remaining serials only on user approval.
- Value mismatch error: recompute fee from class table in this file and retry once.
- Ownership error: calling wallet does not hold such plate. Stop and report.
- Any failure after broadcast: report hash and chain error verbatim. Never resend a claim blindly.

## Notes

- Function names and argument order freeze at contract publication. Values, fees, and claim sizes in this file are final for Series I.
- Minting lives in a separate file: agentmarket-mint-skill.md.
- A plate with a spent claim still trades on market board; claim status shows on listings.
