import { useEffect, useState, type FormEvent } from "react";
import type { UseZuniaSessionResult } from "@zunialab/sdk-react";
import type { EncodeObject, OfflineSigner } from "@cosmjs/proto-signing";
import type { GasPrice, SigningStargateClient } from "@cosmjs/stargate";
import { CHAIN } from "./config";
import { describeError, type EventLogApi } from "./useEventLog";

// CosmJS is most of the bundle, so it loads when first needed.
const loadCosmJs = () => import("@cosmjs/stargate");
const loadSigning = () =>
  Promise.all([import("@cosmjs/proto-signing"), import("@cosmjs/crypto"), import("cosmjs-types/cosmos/tx/v1beta1/tx")]);

/** A send the wallet signed and the page kept instead of broadcasting. */
interface Signed {
  txBytes: Uint8Array;
  mode: "Direct" | "Amino";
  /** Null for Amino, which this page does not re-check. */
  valid: boolean | null;
  /** False for an address the chain has never seen: the signature holds, the chain would still refuse it. */
  broadcastable: boolean;
}

/**
 * Signs without broadcasting, then checks the signature over the bytes the
 * chain verifies. An address the chain has never seen signs as account 0,
 * sequence 0: enough to see the wallet sign, not enough to broadcast.
 */
async function signOnly(
  client: SigningStargateClient,
  signer: OfflineSigner,
  address: string,
  message: EncodeObject,
  memo: string,
  pubKey: Uint8Array,
  gasPrice: GasPrice,
): Promise<Signed> {
  const [{ calculateFee }, [{ isOfflineDirectSigner, makeSignBytes, makeSignDoc }, { Secp256k1, Secp256k1Signature, sha256 }, { TxRaw }]] =
    await Promise.all([loadCosmJs(), loadSigning()]);
  const onChain = await client.getAccount(address);
  // Simulation fails without funds to send; the fixed limit still signs.
  const gas = onChain
    ? await client.simulate(address, [message], memo).then((used) => Math.round(used * 1.4), () => 200_000)
    : 200_000;
  const signerData = { accountNumber: onChain?.accountNumber ?? 0n, sequence: onChain?.sequence ?? 0, chainId: CHAIN.chainId };
  const txRaw = await client.sign(address, [message], calculateFee(gas, gasPrice), memo, signerData);
  const [signature] = txRaw.signatures;
  if (!signature) throw new Error("The wallet returned no signature");
  const direct = isOfflineDirectSigner(signer);
  const valid = direct
    ? Secp256k1.verifySignature(
        Secp256k1Signature.fromFixedLength(signature),
        sha256(makeSignBytes(makeSignDoc(txRaw.bodyBytes, txRaw.authInfoBytes, CHAIN.chainId, signerData.accountNumber))),
        pubKey,
      )
    : null;
  return { txBytes: TxRaw.encode(txRaw).finish(), mode: direct ? "Direct" : "Amino", valid, broadcastable: onChain !== null };
}

/**
 * A plain CosmJS bank send. `getOfflineSignerFor` hands CosmJS the signer for
 * these messages: Amino-only where the connected wallet can only sign them that
 * way (a send to a 32-byte address on Zunia 0.1.4 or older), the full signer
 * everywhere else. With "Broadcast after signing" off, the page keeps the signed
 * transaction, checks it, and broadcasts it only on request.
 */
export function SendPanel({ zunia, log }: { zunia: UseZuniaSessionResult; log: EventLogApi }) {
  const account = zunia.accounts.find((candidate) => candidate.chainId === CHAIN.chainId);
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("1000");
  const [memo, setMemo] = useState("");
  const [broadcast, setBroadcast] = useState(true);
  const [balance, setBalance] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<{ hash: string; height: number }>();
  const [signed, setSigned] = useState<Signed>();
  const [error, setError] = useState<string>();

  const address = account?.address;
  useEffect(() => {
    setBalance(undefined);
    if (!address) return;
    let live = true;
    void (async () => {
      try {
        const { StargateClient } = await loadCosmJs();
        const client = await StargateClient.connect(CHAIN.rpc);
        const coin = await client.getBalance(address, CHAIN.denom);
        client.disconnect();
        if (live) setBalance(`${coin.amount} ${coin.denom}`);
      } catch {
        if (live) setBalance("unavailable");
      }
    })();
    return () => {
      live = false;
    };
  }, [address, sent]);

  function explain(failure: unknown) {
    const message = describeError(failure);
    return /does not exist|insufficient funds/i.test(message)
      ? `This address has no ${CHAIN.denom} on ${CHAIN.chainId} yet. Get testnet tokens from the Osmosis faucet, then send again.`
      : message;
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!address || !account) return;
    setBusy(true);
    setError(undefined);
    setSigned(undefined);
    try {
      const { GasPrice, SigningStargateClient, assertIsDeliverTxSuccess } = await loadCosmJs();
      const message = {
        typeUrl: "/cosmos.bank.v1beta1.MsgSend",
        value: { fromAddress: address, toAddress: recipient.trim(), amount: [{ denom: CHAIN.denom, amount: amount.trim() }] },
      };
      const signer = zunia.session.getOfflineSignerFor(CHAIN.chainId, { messages: [message], memo });
      const gasPrice = GasPrice.fromString(CHAIN.gasPrice);
      const client = await SigningStargateClient.connectWithSigner(CHAIN.rpc, signer, { gasPrice });
      if (!broadcast) {
        const result = await signOnly(client, signer, address, message, memo, account.pubkey, gasPrice);
        client.disconnect();
        setSigned(result);
        log.add("signed, not broadcast", `${result.mode}, ${result.txBytes.length} bytes, signature ${result.valid === false ? "INVALID" : "ok"}`);
        return;
      }
      // A new address is not an error. CosmJS refuses to sign until the chain
      // has an account; the first transaction uses account 0, sequence 0.
      const readAccount = client.getAccount.bind(client);
      client.getSequence = async (accountAddress: string) => {
        const account = await readAccount(accountAddress);
        if (!account) return { accountNumber: 0n, sequence: 0 };
        return { accountNumber: account.accountNumber, sequence: account.sequence };
      };
      const result = await client.signAndBroadcast(address, [message], "auto", memo);
      client.disconnect();
      assertIsDeliverTxSuccess(result);
      setSent({ hash: result.transactionHash, height: result.height });
      log.add("sent", `${amount} ${CHAIN.denom} to ${recipient.trim()}, block ${result.height}`);
    } catch (failure) {
      const message = explain(failure);
      setError(message);
      log.add("send failed", message);
    } finally {
      setBusy(false);
    }
  }

  async function broadcastSigned() {
    if (!signed) return;
    setBusy(true);
    setError(undefined);
    try {
      const { StargateClient, assertIsDeliverTxSuccess } = await loadCosmJs();
      const client = await StargateClient.connect(CHAIN.rpc);
      const result = await client.broadcastTx(signed.txBytes);
      client.disconnect();
      assertIsDeliverTxSuccess(result);
      setSigned(undefined);
      setSent({ hash: result.transactionHash, height: result.height });
      log.add("sent", `the signed transaction, block ${result.height}`);
    } catch (failure) {
      const message = explain(failure);
      setError(message);
      log.add("broadcast failed", message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2>Send tokens</h2>
      <p className="muted">
        Balance <span data-testid="balance">{address ? (balance ?? "loading...") : "connect first"}</span>
      </p>
      <form onSubmit={(event) => void send(event)}>
        <label>
          Recipient
          <input value={recipient} onChange={(event) => setRecipient(event.target.value)} placeholder="osmo1..." required data-testid="send-recipient" />
        </label>
        <label>
          Amount ({CHAIN.denom})
          <input value={amount} onChange={(event) => setAmount(event.target.value.replace(/\D/g, ""))} inputMode="numeric" pattern="[0-9]+" required data-testid="send-amount" />
        </label>
        <label>
          Memo
          <input value={memo} onChange={(event) => setMemo(event.target.value)} maxLength={256} />
        </label>
        <label className="check">
          <input type="checkbox" checked={broadcast} onChange={(event) => setBroadcast(event.target.checked)} data-testid="send-broadcast" />
          Broadcast after signing
        </label>
        <button type="submit" disabled={!zunia.connected || busy} data-testid="send">
          {busy ? "Waiting for the wallet..." : broadcast ? "Send" : "Sign only"}
        </button>
      </form>
      {signed && (
        <div className="success" data-testid="send-signed">
          <p>
            Signed in {signed.mode} mode and kept here ({signed.txBytes.length} bytes, not broadcast).{" "}
            {signed.valid === null
              ? "This page does not re-check Amino signatures."
              : signed.valid
                ? "The signature checks out against your public key."
                : "The signature does NOT match your public key."}
          </p>
          {signed.broadcastable ? (
            <button type="button" disabled={busy} onClick={() => void broadcastSigned()} data-testid="send-broadcast-signed">
              Broadcast it
            </button>
          ) : (
            <p className="muted">The chain has never seen this address, so it would refuse this transaction. Fund the address to broadcast.</p>
          )}
        </div>
      )}
      {sent && (
        <p className="success" data-testid="send-result">
          Included in block {sent.height}: <code>{sent.hash}</code>
        </p>
      )}
      {error && (
        <p className="error" data-testid="send-error">
          {error}
        </p>
      )}
    </section>
  );
}
