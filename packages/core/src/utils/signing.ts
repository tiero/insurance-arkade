import type { SingleKey, RestArkProvider } from "@arkade-os/sdk";
import { Transaction } from "@scure/btc-signer";
import { base64 } from "@scure/base";

/**
 * Signs a transaction PSBT with a single key.
 *
 * @param psbt - PSBT as Uint8Array or base64 string
 * @param identity - SingleKey identity to sign with
 * @param inputIndices - Specific input indices to sign (optional, signs all)
 * @returns Signed PSBT as Uint8Array
 */
export async function signPsbt(
  psbt: Uint8Array | string,
  identity: SingleKey,
  inputIndices?: number[]
): Promise<Uint8Array> {
  const psbtBytes = typeof psbt === "string" ? base64.decode(psbt) : psbt;
  const tx = Transaction.fromPSBT(psbtBytes, { allowUnknown: true });

  const signed = await identity.sign(tx, inputIndices);
  return signed.toPSBT();
}

/**
 * Submits a signed transaction to the Ark server.
 *
 * @param arkProvider - Ark provider instance
 * @param signedPsbt - Signed PSBT as Uint8Array
 * @param checkpointPsbts - Checkpoint PSBTs as Uint8Array[]
 * @returns Object with arkTxid and signedCheckpointTxs
 */
export async function submitTransaction(
  arkProvider: RestArkProvider,
  signedPsbt: Uint8Array,
  checkpointPsbts: Uint8Array[]
): Promise<{ arkTxid: string; signedCheckpointTxs: string[] }> {
  const result = await arkProvider.submitTx(
    base64.encode(signedPsbt),
    checkpointPsbts.map((c) => base64.encode(c))
  );

  return {
    arkTxid: result.arkTxid,
    signedCheckpointTxs: result.signedCheckpointTxs,
  };
}

/**
 * Finalizes a transaction with signed checkpoint transactions.
 *
 * @param arkProvider - Ark provider instance
 * @param arkTxid - Ark transaction ID from submitTx
 * @param signedCheckpoints - Signed checkpoint transactions as base64 strings
 */
export async function finalizeTransaction(
  arkProvider: RestArkProvider,
  arkTxid: string,
  signedCheckpoints: string[]
): Promise<void> {
  await arkProvider.finalizeTx(arkTxid, signedCheckpoints);
}

/**
 * Signs checkpoint transactions with the given identity.
 *
 * @param checkpointTxs - Checkpoint transactions as base64 strings
 * @param identity - SingleKey identity to sign with
 * @returns Signed checkpoint transactions as base64 strings
 */
export async function signCheckpoints(
  checkpointTxs: string[],
  identity: SingleKey
): Promise<string[]> {
  const signedCheckpoints: string[] = [];

  for (const checkpointB64 of checkpointTxs) {
    const tx = Transaction.fromPSBT(base64.decode(checkpointB64), {
      allowUnknown: true,
    });
    const signed = await identity.sign(tx, [0]);
    signedCheckpoints.push(base64.encode(signed.toPSBT()));
  }

  return signedCheckpoints;
}
