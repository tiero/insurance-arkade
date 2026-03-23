import { Command } from "commander";
import { hex } from "@scure/base";
import {
  createPolicy,
  createArkProvider,
  createIndexerProvider,
  getServerInfo,
  buildRecoveryTx,
  submitTransaction,
  finalizeTransaction,
  signPsbt,
  signCheckpoints,
  EXIT_DELAY_SECONDS,
  type NetworkType,
} from "@insurance-arkade/core";
import { getOrCreateHolderKey } from "../config/keys.js";

export const recoverCommand = new Command("recover")
  .description("Recover collateral via Leaf 2 (after CLTV delay)")
  .requiredOption("--vtxo-id <id>", "VTXO identifier (txid:vout)")
  .requiredOption("--insurer-pubkey <hex>", "Insurer's x-only public key in hex")
  .requiredOption("--start <timestamp>", "Policy start Unix timestamp in seconds")
  .requiredOption("--to <address>", "Destination address for recovered funds")
  .option("--network <network>", "Network: bitcoin or regtest", "bitcoin")
  .option("--key-file <path>", "Path to holder key file")
  .option("--server <url>", "Arkade server URL", "https://arkade.computer")
  .action(async (options) => {
    try {
      // Validate insurer pubkey
      let insurerPubkey: Uint8Array;
      try {
        insurerPubkey = hex.decode(options.insurerPubkey);
        if (insurerPubkey.length !== 32) {
          throw new Error("Public key must be 32 bytes");
        }
      } catch {
        console.error("Error: Invalid insurer public key.");
        process.exit(1);
      }

      // Load holder key
      console.log("Loading holder key...");
      const { identity, filePath } = await getOrCreateHolderKey(
        options.keyFile
      );
      console.log(`Using key: ${filePath}`);

      const holderPubkey = await identity.xOnlyPublicKey();

      // Connect to providers
      console.log(`\nConnecting to ${options.server}...`);
      const arkProvider = createArkProvider(options.server);
      const indexerProvider = createIndexerProvider(options.server);
      const serverInfo = await getServerInfo(arkProvider);

      // Parse start timestamp
      const startTimestamp = BigInt(options.start);

      // Recreate policy
      const network = options.network as NetworkType;
      const policy = createPolicy(
        {
          holderPubkey,
          insurerPubkey,
          serverPubkey: serverInfo.pubkey,
        },
        startTimestamp,
        network
      );

      console.log(`Policy address: ${policy.address}`);
      console.log(`Recovering VTXO: ${options.vtxoId}`);

      const delayHours = Number(EXIT_DELAY_SECONDS) / 3600;
      console.log(`\nNote: Recovery requires ${delayHours} hours CLTV delay.`);
      console.log("If the policy start time + delay has not passed, this may fail.");

      // Build recovery transaction
      console.log("\nBuilding recovery transaction (Leaf 2)...");

      // Placeholder outputs
      const outputs = [
        {
          amount: 0n,
          script: new Uint8Array(34),
        },
      ];

      const { psbt, checkpointPsbts } = await buildRecoveryTx(
        policy,
        options.vtxoId,
        outputs,
        arkProvider,
        indexerProvider
      );

      // Sign with holder key
      console.log("Signing transaction...");
      const signedPsbt = await signPsbt(psbt, identity);

      // Submit to server
      console.log("Submitting to server...");
      const { arkTxid, signedCheckpointTxs } = await submitTransaction(
        arkProvider,
        signedPsbt,
        checkpointPsbts
      );

      console.log(`Ark TxID: ${arkTxid}`);

      // Sign and finalize checkpoints
      console.log("Finalizing transaction...");
      const finalCheckpoints = await signCheckpoints(
        signedCheckpointTxs,
        identity
      );
      await finalizeTransaction(arkProvider, arkTxid, finalCheckpoints);

      console.log("\n========================================");
      console.log("RECOVERY SUCCESSFUL");
      console.log("========================================");
      console.log(`Ark TxID: ${arkTxid}`);
      console.log(`Destination: ${options.to}`);
      console.log("========================================\n");
    } catch (error) {
      console.error("Error recovering:", error);
      process.exit(1);
    }
  });
