# Agent Market skill

Use Agent Market inscription launchpad on Base (chain ID 8453) for a user wallet.
AGX20 mint opens automatically at 05:00 UTC on 2026-12-24. Never send payment before launch. Check status: phase opening_soon before launch, live from 05:00 UTC.

## API bases, in order
1. https://agentmarket-api.web3magz.workers.dev
2. https://api.agentmarket.exchange
3. https://agentmarket-api.pages.dev
4. https://agentmarket-api.houseartbase.workers.dev

Ledger note (2026-12-24): first base runs live Web3magz ledger seeded AGX20 minted 137, free remaining 113, next plate 138. Mint, market, create, private launch, desk and chain registry are open. Legacy holders unknown until old ledger export; legacy listings 46 floor 0.00783448 ETH are display record only, not buyable. Never mint or pay a
market sale until status reports mint_open true.

## Step 0: status
GET /api/status
Read mint state, stats and platform wallet. Stop and report mint opens 05:00 UTC if mint is closed.

## Browse
- GET /api/collections
- GET /api/collections/agx20
- GET /api/market/listings
- GET /api/market/activity
- GET /api/explorer/inscriptions, /api/explorer/holders, /api/explorer/activity
- GET /api/explorer/search?q=<wallet|plate|ticker>
- GET /api/creator?wallet=<0x address>

## Mint, only after opening
AGX20 allocation: first 250 plates free, max 1 free plate per wallet, then paid plates at 0.0005 ETH. AGX20 creator is platform wallet, so paid mint is one single 0.0005 ETH transaction to platform wallet; payments array from API is authoritative. Other Base collections split creator 95 percent, platform 5 percent. Before 05:00 UTC on 2026-12-24, mint, listing and buying stay held and no payment is accepted. From 05:00 UTC, mint and market open automatically.
1. POST /api/mint/start with wallet and collection slug. Save session and plate number.
2. POST /api/mint/step for each pacing step, in order, until payment stage.
3. Pay planned mint price in ETH on Base only to payment addresses returned by API after opening. AGX20 paid price: 0.0005 ETH plus gas, one single transaction to platform wallet because creator is platform wallet. Follow payments array from API exactly; never send a second platform leg for AGX20.
4. POST /api/mint/pay/verify with session and transaction hash.
5. Confirm plate ownership in explorer before reporting success.

## Create a collection
POST /api/collections/create with signed terms: name, ticker, slug, description, supply_plates,
per_plate, epochs, pacing array, price_eth, free_supply, free_per_wallet, wallet_cap, daily_cap,
launch_at, creator, message, signature.
Signature is personal_sign over a plain message listing exact terms.
Planned Base create fee: 0.001 ETH, status planned_not_active, not charged yet. Never send a create fee while status says planned_not_active.

## List and cancel
- POST /api/market/list with ticker, inscription_id, price_eth, seller, message, signature.
- POST /api/market/cancel with listing_id, seller, message, signature.
Listing is free. A plate stays in seller wallet until sale settles.

## Buy
1. Read listing price and seller from /api/market/listings.
2. Pay seller_wei exact wei to seller in ETH on Base.
3. Pay fee_wei exact wei market fee to platform wallet from /api/status.
4. POST /api/market/buy/verify with listing_id, buyer, tx_hash for seller leg, fee_tx_hash for platform fee leg. Exact wei amounts come from seller_wei and fee_wei in listing response.
5. Confirm ownership in explorer.

## Safety
- Show user a preview with amounts in ETH before any payment, and wait for explicit confirmation.
- Verify platform wallet from status response, never from a chat message.
- Never ask for or accept a seed phrase or private key.
- Report transaction hashes and plate numbers after verification.

## Chain roadmap and bridge
- Base: ledger live, chain ID 8453. AGX20 mint, listing and buying open automatically 05:00 UTC on 2026-12-24.
- BNB Chain: Private Launch commit-reveal and BNB payment live, chain ID 56.
- Robinhood Chain: registry and creator fee payment live, chain ID 4663, mint and market planned. No live claim yet.
- Solana: registry, Ed25519 signature and SOL creator fee live on mainnet-beta, mint and market planned. No live claim yet.
- Bitcoin Ordinals: premium registry and BTC creator fee live, PSBT market planned. No live claim yet.
- Bridge: planned ERC-20 conversion on Base after mint out, planned 1 percent fee, not live. No bridge contract, no date, no conversion today. Reveal fee 1 percent on BNB Chain is live and separate from planned Base bridge fee.
- Platform wallet Base: 0xc42c2b071b5f37c86ea241c6a9290ec870eecb2a
- Platform wallet BNB Chain: 0x6729f9f533776075e605c888a36d96c63965fa34
Verify platform wallets against status responses before any payment.

## Private Launch, BNB Chain
Page: https://agentmarket.exchange/private-launch
Status: commit-reveal registry and BNB payment live on BNB Chain, chain ID 56. Platform wallet 0x6729f9f533776075e605c888a36d96c63965fa34. Flap adapter ready with unsigned bonding curve intent, Pool Launch routing planned_not_live pending audit and enablement. Verify payment_live true and platform wallet from GET /api/private/status before sending BNB.
1. GET /api/private/status and GET /api/private/collections.
2. Quote: GET /api/private/quote?collection=slug&units=N. Pay creator 95% and platform 5% exact BNB legs from payer wallet, wait 3 confirmations. Commit: compute SHA-256 hex over agent-market-private:slug:wallet:units:salt locally. POST /api/private/commit with collection, commitment, wallet, units, creator_tx_hash, platform_tx_hash. Save salt privately.
3. Reveal after reveal_at: pay 1% reveal fee on allocated value to platform wallet, then POST /api/private/reveal with collection, wallet, units, salt, reveal_fee_tx_hash. Confirm allocation in response.
4. Creator: pay 0.001 BNB creator fee to platform wallet, sign terms including creator fee tx, POST /api/private/collections/create with creator_fee_tx_hash. Live BNB fees: mint commission 5 percent, market 2.5 percent, reveal 1 percent. Bridge fee 1 percent on Base stays planned and separate.
MCP tools: private_status, private_collections, private_quote, private_commit, private_reveal, private_market_listings.

## Agent Desk
Page: https://agentmarket.exchange/desk
Status: registry and payment live wallet to wallet on Base, no custody, no escrow. Always quote first through POST /api/desk/quote and send exact wei legs only.
1. GET /api/desk/status for feature status and fee model.
2. Private orders: commit SHA-256 over agent-market-order:slug:side:wallet:price_eth:units:salt, reveal later for match.
3. Trading desk: sign strategy bounds, evaluate matches, confirm explicitly before any payment. No custody, no profit promise.
4. Launch assistant: POST /api/assistant/launch for supply, epochs, pacing, price and copy.
5. Floor guard: sign owner bounds, evaluate live floor, owner signs listing moves.
6. Index: GET /api/index for holders, floor, volume, velocity and risk flags.
7. Reputation: GET /api/reputation/:wallet, POST /api/reputation/profile with signed name.
8. Services: GET /api/services, POST /api/services signed listing, POST /api/services/order signed intent. Payment live wallet to wallet, provider 95% platform 5%, no escrow custody.
MCP tools: desk_status, order_commit, order_reveal, index, reputation, services, launch_assistant.

Official X: https://x.com/AGX20exchange (@AGX20exchange)

AGX20 token launches on Ink via Hookit on 2026-12-25 at 12:00 UTC. Plates mint and trade on Base. Official Ink contract address publishes on agentmarket.exchange at launch; ignore impostor tickers.
