# @zunialab/interchain

## 0.1.3

### Patch Changes

- Published from GitHub Actions through npm trusted publishing, with a provenance attestation that ties the tarball to this repository's release workflow. No code change.

## 0.1.2

### Patch Changes

- bd82bd4: CosmWasm smart queries are sent as padded base64url. The REST gateway decodes only standard base64 or padded base64url, so unpadded queries failed with HTTP 400 about two times in three (`contract_info`, `tokens`…). Collections went missing and a pasted contract read as "endpoint unreachable". A contract's own rejection (HTTP 500 "query wasm contract failed") is now a `contract-error`, not retried and not reported as an outage.

## 0.1.1

### Patch Changes

- 50d52ce: `classifyTxFailure`'s `unauthorized` message names the other cause of a refused signature: the wallet signed different bytes than the chain checks.
- 50d52ce: Plan a swap whose funds are already on the venue chain as one contract call (no ibc-hooks needed), and settle a tracked route whose first hop is that swap once its outbound packet is acknowledged.

## 0.1.0

First public release: IBC channel discovery and verification, denom unwinding, packet-forward and ibc-hooks memos, cross-chain swaps and NFTs, packet tracking.
