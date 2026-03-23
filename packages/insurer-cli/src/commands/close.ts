import { Command } from "commander";
import { hex, base64 } from "@scure/base";
import {
  createPolicy,
  createArkProvider,
  createIndexerProvider,
  getServerInfo,
  buildForfeitTx,
  signPsbt,
  type NetworkType,
} from "@insurance-arkade/core";
import { getOrCreateInsurerKey } from "../config/keys.js";

export const closeCommand = new Command("close")
  .description("Initiate cooperative close via Leaf 0 (requires holder signature)")
  .requiredOption("--vtxo-id <id>", "VTXO identifier (txid:vout)")
  .requiredOption("--holder-pubkey <hex>", "Holder's x-only public key in hex")
  .requiredOption("--start <timestamp>", "Policy start Unix timestamp in seconds")
  .option("--holder-amount <sats>", "Amount to send to holder in satoshis")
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
      console.log(`Closing VTXO: ${options.vtxoId}`);

      // Build forfeit transaction
      console.log("\nBuilding cooperative close transaction (Leaf 0)...");

      // Placeholder outputs - in production would be properly configured
      const outputs = [
        {
          amount: BigInt(options.holderAmount || 0),
          script: new Uint8Array(34),
        },
      ];

      const { psbt, checkpointPsbts } = await buildForfeitTx(
        policy,
        options.vtxoId,
        outputs,
        arkProvider,
        indexerProvider
      );

      // Sign with insurer key
      console.log("Signing transaction with insurer key...");
      const partiallySignedPsbt = await signPsbt(psbt, identity);

      // Output the partially signed PSBT for holder
      console.log("\n========================================");
      console.log("COOPERATIVE CLOSE - AWAITING HOLDER");
      console.log("========================================");
      console.log("\nPartially signed PSBT (insurer signature added):");
      console.log(base64.encode(partiallySignedPsbt));
      console.log("\nCheckpoint PSBTs:");
      checkpointPsbts.forEach((cp, i) => {
        console.log(`Checkpoint ${i}: ${base64.encode(cp)}`);
      });
      console.log("\n========================================");
      console.log("Send the PSBT to the holder to add their signature.");
      console.log("Once signed by holder, submit to complete the close.");
      console.log("========================================\n");
    } catch (error) {
      console.error("Error initiating close:", error);
      process.exit(1);
    }
  });
