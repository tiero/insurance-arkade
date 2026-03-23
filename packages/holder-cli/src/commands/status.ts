import { Command } from "commander";
import { hex } from "@scure/base";
import {
  createPolicy,
  createArkProvider,
  createIndexerProvider,
  getServerInfo,
  getPolicyVtxos,
  EXIT_DELAY_SECONDS,
  INSURER_FINAL_SECONDS,
  type NetworkType,
} from "@insurance-arkade/core";
import { getOrCreateHolderKey } from "../config/keys.js";

export const statusCommand = new Command("status")
  .description("Check policy state and VTXO balances")
  .requiredOption("--insurer-pubkey <hex>", "Insurer's x-only public key in hex")
  .requiredOption("--start <timestamp>", "Policy start Unix timestamp in seconds")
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
      const { identity, isNew, filePath } = await getOrCreateHolderKey(
        options.keyFile
      );

      if (isNew) {
        console.log(`Generated new holder key: ${filePath}`);
        console.log("IMPORTANT: Back up this file!");
      } else {
        console.log(`Using key: ${filePath}`);
      }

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

      // Get VTXOs
      const vtxos = await getPolicyVtxos(indexerProvider, policy, true);

      // Calculate totals
      const totalBalance = vtxos.reduce((sum, v) => sum + v.value, 0n);
      const vtxoCount = vtxos.length;

      // Output results
      console.log("\n========================================");
      console.log("POLICY STATUS");
      console.log("========================================");
      console.log(`\nPolicy Address: ${policy.address}`);
      console.log(`\nHolder Pubkey:  ${hex.encode(holderPubkey)}`);
      console.log(`Insurer Pubkey: ${options.insurerPubkey}`);
      console.log(`Network: ${network}`);

      console.log("\n----------------------------------------");
      console.log("BALANCE");
      console.log("----------------------------------------");
      console.log(`Total: ${totalBalance} sats`);
      console.log(`VTXOs: ${vtxoCount}`);

      if (vtxos.length > 0) {
        console.log("\n----------------------------------------");
        console.log("VTXO DETAILS");
        console.log("----------------------------------------");
        for (const vtxo of vtxos) {
          console.log(`  ${vtxo.txid}:${vtxo.vout}`);
          console.log(`    Value: ${vtxo.value} sats`);
          if (vtxo.blockHeight) {
            console.log(`    Block: ${vtxo.blockHeight}`);
          }
        }
      }

      const exitDelayHours = Number(EXIT_DELAY_SECONDS) / 3600;
      const insurerFinalDays = Number(INSURER_FINAL_SECONDS) / 86400;

      console.log("\n----------------------------------------");
      console.log("SPENDING PATHS");
      console.log("----------------------------------------");
      console.log(`  Leaf 0 (Forfeit):        Holder + Insurer + Server (anytime)`);
      console.log(`  Leaf 1 (Insurer Claim):  Insurer + Server (anytime)`);
      console.log(`  Leaf 2 (Holder Recovery): Holder + Server (after ${exitDelayHours}h)`);
      console.log(`  Leaf 3 (Onchain Coop):   Holder + Insurer (after ${exitDelayHours}h, no server)`);
      console.log(`  Leaf 4 (Insurer Final):  Insurer only (after ${insurerFinalDays} days)`);

      console.log("\n========================================\n");
    } catch (error) {
      console.error("Error checking status:", error);
      process.exit(1);
    }
  });
