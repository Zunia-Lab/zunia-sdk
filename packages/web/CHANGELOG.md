# @zunialab/sdk-web

## 0.2.1

### Patch Changes

- Published from GitHub Actions through npm trusted publishing, with a provenance attestation that ties the tarball to this repository's release workflow. No code change.
- Updated dependencies
  - @zunialab/sdk-core@0.2.1

## 0.2.0

### Minor Changes

- 32674f6: App-to-app return for QR pairing with Zunia mobile, and the relay's limits.
  
  - sdk-core: pairing links take `ret`, where the wallet returns after the user answers when the link opened it on the same device (`returnUrl` in `buildPairingUri`/`parsePairingUri`, rule in `isValidReturnUrl`). `buildWakeUri`/`parseWakeUri` for `zunia://connect/wake?sid=…`. `ZUNIA_CONNECT_LIMITS`, `sealedFrameBytes` and `ConnectCipher.sealedBytes`. New error reasons `too-large` and `queue-full`. `ZuniaPairing.appUri`. Shared vectors gain return targets and wake links.
  - sdk-web: `NativeWsTransport` options `returnUrl` and `openWallet: "auto" | "never"`. On a phone browser the pairing's `appUri` carries `ret` (default: this page), and once paired from the phone each signing request opens Zunia with a wake link. `session.openWallet()`, `isPhoneBrowser()`. A request over 512 KiB once encrypted is refused before it leaves (`INVALID_PARAMS`, `too-large`); a relay `QUEUE_FULL` fails that request at once (`NETWORK`, `queue-full`) instead of at the timeout, and it is not sent again.
  - sdk-react: `ConnectPairingModal` shows "Open the Zunia app" (now `pairing.appUri`) only in phone and tablet browsers, first, with the QR code below for another phone; `showAppLink` overrides. `useZuniaSession` returns `openWallet`.

### Patch Changes

- b45213d: A `connect()` made while a restore is still running is no longer lost. `useZuniaSession` restores on mount, and in a browser without the extension that restore waits up to 1.5 s for it: a Connect pressed in that time fell back to `idle`, with no QR code and no error. The connection now takes over, a restore started during a connection leaves it alone, and a connection that fails after a newer one replaced it no longer resets the newer one.
- Updated dependencies [32674f6]
  - @zunialab/sdk-core@0.2.0

## 0.1.1

### Patch Changes

- 50d52ce: Sign with every Zunia extension the way it can, and say what to do when it cannot.
  
  - `session.getOfflineSignerFor(chainId, { messages, memo })`, with `zuniaCapabilities(provider)`, `zuniaSignMode()` and `aminoNeedsEscaping()`: on Zunia 0.1.4 or older a contract call or a send to a 32-byte address gets the Amino-only signer (their Direct decoder refuses 32-byte contracts and recipients); everything else, and everything from Zunia 0.1.5, keeps Direct.
  - `ZuniaProvider` types `extensionVersion`, `features` and `isZunia` (Zunia 0.1.5). `ZUNIA_SIGNING_FEATURES` and `ZuniaCapabilities` cover every feature 0.1.5 reports: `directContractCalls`, `directSends32`, `directPoolmanager`, `directExactOut`, `aminoEscaping` and `aminoPoolmanager`. `getZunia({ preferAlias: true })` no longer takes another wallet's `window.keplr` for Zunia.
  - An Amino signature over unescaped `&`, `<`, `>` (Zunia 0.1.4 or older) is refused before broadcast: `UNSUPPORTED`, `reason: "amino-escaping"`. `checkAminoSignature()` does the same check for raw `window.zunia` callers.
  - Behaviour change: `serializeAminoSignDoc()` writes U+2028 and U+2029 as `\u2028` and `\u2029`, as the chain does (Go's `json.Marshal`). For a document holding either character its bytes now differ from CosmJS `serializeSignDoc`, and `checkAminoSignature()` reads a signature over them unescaped as `unescaped`. Every other document gives the same bytes as before.
  - `explainZuniaError()`: a title and a next step for every error. `ZuniaConnectError.reason` names blind signing, Amino escaping, an expired prompt and a stale page. An expired Zunia prompt is now `TIMEOUT` (was `USER_REJECTED`); an extension updated under the page is `DISCONNECTED` (was `INTERNAL`).
  - `session.unlock()`, and `locked` / `unlock` on `useZuniaSession`: after a restore that found Zunia locked, one click opens the unlock window and keeps the site's grant. CosmJS's first `getAccounts` unlocks the same way instead of failing with no account. `connect()` over a live extension session no longer revokes the grant first.
  - `ZUNIA_EXTENSION_IDS.gecko` is the published Firefox add-on id, `wallet@zunialab.com`.
- Updated dependencies [50d52ce]
  - @zunialab/sdk-core@0.1.1

## 0.1.0

First public release.

- One session API over three transports: the Zunia extension, a phone paired by QR code through the relay (`zunia.connect.v2`, end-to-end encrypted), and WalletConnect v2.
- `session.signIn()` for sign-in only, `restoreSession()` to reattach after a reload without prompting.
- Live events: accounts, chains, locking, disconnection. Snapshots for UI stores.
- QR pairing survives network drops: heartbeat, reconnect with backoff, resend of unconfirmed requests, per-request timeouts.
- Results normalized to `Uint8Array` and `bigint` on every transport, so CosmJS works unchanged.
- `renderQrSvg`, the Connect with Zunia button and its stylesheet (`@zunialab/sdk-web/connect-button.css`).
- `session.suggestChain` asks the extension to add a chain. QR and WalletConnect sessions cannot add chains.
