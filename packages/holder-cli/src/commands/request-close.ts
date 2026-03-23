import { Command } from "commander";
import { hex, base64 } from "@scure/base";
import {
  createPolicy,
  createArkProvider,
  createIndexerProvider,
  createOnchainProvider,
  getServerInfo,
  getChainTip,
  buildForfeitTx,
  signPsbt,
  type NetworkType,
} from "@insurance-arkade/core";
import { getOrCreateHolderKey } from "../config/keys.js";

export const requestCloseCommand = new Command("request-close")
  .description("Request cooperative close - sign and send to insurer")
  .requiredOption("--vtxo-id <id>", "VTXO identifier (txid:vout)")
  .requiredOption("--insurer-pubkey <hex>", "Insurer's x-only public key in hex")
  .requiredOption("--start <timestamp>", "Policy start Unix timestamp in seconds")
  .option("--to <address>", "Your destination address for returned funds")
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

      // Get current block height for CLTV timelocks
      const esploraUrl = options.network === "regtest"
        ? "http://localhost:3000"
        : "https://mempool.space/api";
      const onchainProvider = createOnchainProvider(esploraUrl);
      const currentBlockHeight = await getChainTip(onchainProvider);

      // Parse start timestamp directly
      const startTimestamp = BigInt(options.start);

      console.log(`\n[DEBUG] Current block height: ${currentBlockHeight}`);
      console.log(`[DEBUG] Start timestamp: ${startTimestamp}`);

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

      console.log(`[DEBUG] Policy pkScript hex: ${hex.encode(policy.pkScript)}`);
      console.log(`Policy address: ${policy.address}`);
      console.log(`Requesting close for VTXO: ${options.vtxoId}`);

      // Build forfeit transaction
      console.log("\nBuilding cooperative close request (Leaf 0)...");

      // Placeholder outputs
      const outputs = [
        {
          amount: 0n,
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

      // Sign with holder key
      console.log("Signing transaction with holder key...");
      const partiallySignedPsbt = await signPsbt(psbt, identity);

      // Output the partially signed PSBT for insurer
      console.log("\n========================================");
      console.log("CLOSE REQUEST - SEND TO INSURER");
      console.log("========================================");
      console.log("\nPartially signed PSBT (holder signature added):");
      console.log(base64.encode(partiallySignedPsbt));
      console.log("\nCheckpoint PSBTs:");
      checkpointPsbts.forEach((cp, i) => {
        console.log(`Checkpoint ${i}: ${base64.encode(cp)}`);
      });
      console.log("\n----------------------------------------");
      console.log("NEXT STEPS");
      console.log("----------------------------------------");
      console.log("1. Send this PSBT to the insurer");
      console.log("2. Insurer adds their signature");
      console.log("3. Insurer submits to server");
      console.log("4. Funds returned to you");
      console.log("========================================\n");
    } catch (error) {
      console.error("Error requesting close:", error);
      process.exit(1);
    }
  });
