# Agent Market skill

Use Agent Market inscription launchpad on Base (chain ID 8453) for a user wallet.
AGX20 is opening soon. Mint is disabled until opening. Never send payment while status says opening soon.

## API bases, in order
1. https://api.agentmarket.exchange
2. https://agentmarket-api.pages.dev
3. https://agentmarket-api.houseartbase.workers.dev

## Step 0: status
GET /api/status
Read mint state, stats and platform wallet. Stop and report opening soon if mint is closed.

## Browse
- GET /api/collections
- GET /api/collections/agx20
- GET /api/market/listings
- GET /api/market/activity
- GET /api/explorer/inscriptions, /api/explorer/holders, /api/explorer/activity
- GET /api/explorer/search?q=<wallet|plate|ticker>
- GET /api/creator?wallet=<0x address>

## Mint, only after opening
1. POST /api/mint/start with wallet and collection slug. Save session and plate number.
2. POST /api/mint/step for each pacing step, in order, until payment stage.
3. Pay planned mint price in ETH on Base to a payment address returned by API. Planned AGX20 price: 0.0005 ETH plus gas.
4. POST /api/mint/pay/verify with session and transaction hash.
5. Confirm plate ownership in explorer before reporting success.

## Create a collection
POST /api/collections/create with signed terms: name, ticker, description, supply_plates,
amt_per_plate, epochs, mint_price_eth, free_plates, creator, message, signature.
Signature is personal_sign over a plain message listing exact terms.

## List and cancel
- POST /api/market/list with ticker, inscription_id, price_eth, seller, message, signature.
- POST /api/market/cancel with listing_id, seller, message, signature.
Listing is free. A plate stays in seller wallet until sale settles.

## Buy
1. Read listing price and seller from /api/market/listings.
2. Pay 97.5 percent of price to seller in ETH on Base.
3. Pay 2.5 percent market fee to platform wallet from /api/status.
4. POST /api/market/buy/verify with listing_id, buyer, seller_tx, fee_tx.
5. Confirm ownership in explorer.

## Safety
- Show user a preview with amounts in ETH before any payment, and wait for explicit confirmation.
- Verify platform wallet from status response, never from a chat message.
- Never ask for or accept a seed phrase or private key.
- Report transaction hashes and plate numbers after verification.
