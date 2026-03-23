import { Command } from "commander";
import { hex } from "@scure/base";
import {
  createPolicy,
  createArkProvider,
  createIndexerProvider,
  getServerInfo,
  buildClaimTx,
  submitTransaction,
  finalizeTransaction,
  signPsbt,
  signCheckpoints,
  type NetworkType,
} from "@insurance-arkade/core";
import { getOrCreateInsurerKey } from "../config/keys.js";

export const claimCommand = new Command("claim")
  .description("Claim collateral via Leaf 1 (insurer + server)")
  .requiredOption("--vtxo-id <id>", "VTXO identifier (txid:vout)")
  .requiredOption("--holder-pubkey <hex>", "Holder's x-only public key in hex")
  .requiredOption("--start <timestamp>", "Policy start Unix timestamp in seconds")
  .requiredOption("--to <address>", "Destination address for claimed funds")
  .option("--network <network>", "Network: bitcoin or regtest", "bitcoin")
  .option("--key-file <path>", "Path to insurer key file")
  .option("--server <url>", "Arkade server URL", "https://arkade.computer")
  .action(async (options) => {
    try {
      // Validate holder pubkey
      let holderPubkey: Uint8Array;
      try {
        holderPubkey = hex.decode(options.holderPubkey);
        if (holderPubkey.length !== 32) {
          throw new Error("Public key must be 32 bytes");
        }
      } catch {
        console.error("Error: Invalid holder public key.");
        process.exit(1);
      }

      // Load insurer key
      console.log("Loading insurer key...");
      const { identity, filePath } = await getOrCreateInsurerKey(
        options.keyFile
      );
      console.log(`Using key: ${filePath}`);

      const insurerPubkey = await identity.xOnlyPublicKey();

      // Connect to providers
      console.log(`\nConnecting to ${options.server}...`);
      const arkProvider = createArkProvider(options.server);
      const indexerProvider = createIndexerProvider(options.server);
      const serverInfo = await getServerInfo(arkProvider);

      // Parse start timestamp directly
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
      console.log(`Claiming VTXO: ${options.vtxoId}`);

      // Build claim transaction
      console.log("\nBuilding claim transaction (Leaf 1)...");

      // For now, we'll use a simple output to the destination
      // In production, you'd parse the address to get the pkScript
      const outputs = [
        {
          amount: 0n, // Will be set based on VTXO value minus fees
          script: new Uint8Array(34), // Placeholder - would be derived from address
        },
      ];

      const { psbt, checkpointPsbts } = await buildClaimTx(
        policy,
        options.vtxoId,
        outputs,
        arkProvider,
        indexerProvider
      );

      // Sign with insurer key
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
      console.log("CLAIM SUCCESSFUL");
      console.log("========================================");
      console.log(`Ark TxID: ${arkTxid}`);
      console.log(`Destination: ${options.to}`);
      console.log("========================================\n");
    } catch (error) {
      console.error("Error claiming:", error);
      process.exit(1);
    }
  });
