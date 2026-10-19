# Example dApp

A Vite + React app that uses the Zunia SDK the way a real dApp would:

- Connect with the browser extension, a phone by QR code, or WalletConnect.
- Restore the session after a reload, without a prompt.
- Sign in, verified by a small server (`server/sign-in.ts`).
- Sign a free-form message. This opens the message popup, separate from sign-in.
- Sign an Amino document. The wallet signs it and the page does not broadcast it.
- Send tokens with CosmJS through `session.getOfflineSignerFor()`, which picks Direct or Amino for the connected wallet. Untick **Broadcast after signing** to sign only: the page checks the Direct signature against the account's public key and broadcasts it only when asked. An address the chain has never seen still signs this way, which tests a phone without faucet tokens.
- Suggest a chain the extension does not already know. This opens the add-chain popup. QR and WalletConnect cannot add chains.
- Log every event the wallet sends back: account switches, locking, revocation.

It defaults to the Osmosis testnet (`osmo-test-5`), where tokens come from a faucet.

## Run it

From the repository root:

```bash
pnpm install
pnpm build
pnpm --filter zunia-example-dapp dev
```

Open http://localhost:5173 (not 127.0.0.1). Sign-in checks the host the page is actually served on, which is `localhost` plus the port Vite bound. Set `SIGN_IN_DOMAIN` only when that host is fixed.

- **Extension:** install the Zunia extension in the same browser.
- **Phone (QR code):** the phone must reach the relay. With the public one, put `VITE_ZUNIA_API=https://api.zunialab.com` in `.env.local` and scan with the Zunia app (the scan button at the top, or Browser → Scan a connect code). To run your own, start the relay from [zunia-backend](https://github.com/Zunia-Lab/zunia-backend) (`pnpm dev` listens on port 8788) and set `VITE_ZUNIA_API` to your computer's address on the local network.
- **WalletConnect:** set `VITE_WALLETCONNECT_PROJECT_ID`. The Zunia mobile app does not sign WalletConnect requests yet, so use a wallet that does, or the QR option with Zunia mobile.

## Settings

Put them in `.env.local`:

| Variable | Default |
|----------|---------|
| `VITE_CHAIN_ID` | `osmo-test-5` |
| `VITE_CHAIN_RPC` | `https://rpc.testnet.osmosis.zone` |
| `VITE_CHAIN_DENOM` | `uosmo` |
| `VITE_CHAIN_GAS_PRICE` | `0.025uosmo` |
| `VITE_ZUNIA_API` | `http://localhost:8788` |
| `VITE_WALLETCONNECT_PROJECT_ID` | none |
| `SIGN_IN_DOMAIN` (server side) | `localhost:5173` |

## Where to look

- `src/App.tsx`: connecting, the pairing dialog, restore on load, unlocking a wallet that was locked on load. In development (`pnpm dev`) it also sets `window.zuniaExample = { session }`, which the end-to-end tests sign through.
- `src/SignInPanel.tsx` and `server/sign-in.ts`: both halves of sign-in. The server keeps nonces in memory; use a shared store when you run several processes.
- `src/Approvals.tsx`: message signature, Amino signature, and chain suggestion.
- `src/SendPanel.tsx`: CosmJS with `session.getOfflineSignerFor()`.
- `src/useEventLog.ts`: subscribing to session events.

`pnpm build && pnpm preview` serves the production build with the same `/api` routes, without `window.zuniaExample`. The end-to-end tests in zunia-e2e run the development server.
