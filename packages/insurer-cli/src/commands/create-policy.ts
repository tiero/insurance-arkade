import { Command } from "commander";
import { hex } from "@scure/base";
import {
  createPolicy,
  createArkProvider,
  getServerInfo,
  type NetworkType,
} from "@insurance-arkade/core";
import { getOrCreateInsurerKey } from "../config/keys.js";

export const createPolicyCommand = new Command("create-policy")
  .description("Generate a policy address from holder's public key")
  .requiredOption(
    "--holder-pubkey <hex>",
    "Holder's x-only public key in hex (32 bytes)"
  )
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
          throw new Error("Public key must be 32 bytes (x-only format)");
        }
      } catch {
        console.error(
          "Error: Invalid holder public key. Must be 32 bytes hex (x-only format)."
        );
        process.exit(1);
      }

      // Get or create insurer key
      console.log("Loading insurer key...");
      const { identity, isNew, filePath } = await getOrCreateInsurerKey(
        options.keyFile
      );

      if (isNew) {
        console.log(`Generated new insurer key: ${filePath}`);
        console.log(
          "IMPORTANT: Back up this file! You will need it to claim collateral."
        );
      } else {
        console.log(`Using existing key: ${filePath}`);
      }

      const insurerPubkey = await identity.xOnlyPublicKey();
      console.log(`Insurer pubkey: ${hex.encode(insurerPubkey)}`);

      // Connect to Arkade server
      console.log(`\nConnecting to ${options.server}...`);
      const arkProvider = createArkProvider(options.server);
      const serverInfo = await getServerInfo(arkProvider);

      console.log(`Server pubkey: ${hex.encode(serverInfo.pubkey)}`);
      console.log(`Network: ${serverInfo.network}`);

      // Use current Unix timestamp for CLTV timelocks
      const startTimestamp = BigInt(Math.floor(Date.now() / 1000));
      console.log(`Start timestamp: ${startTimestamp}`);

      // Create policy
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

      // Output results
      console.log("\n========================================");
      console.log("POLICY CREATED SUCCESSFULLY");
      console.log("========================================");
      console.log(`\nPolicy Address: ${policy.address}`);
      console.log(`\nHolder Pubkey:  ${options.holderPubkey}`);
      console.log(`Insurer Pubkey: ${hex.encode(insurerPubkey)}`);
      console.log(`Server Pubkey:  ${hex.encode(serverInfo.pubkey)}`);
      console.log(`\nStart Timestamp: ${startTimestamp}`);
      console.log(`Network: ${network}`);
      console.log(`\nScript Hash: ${hex.encode(policy.pkScript)}`);
      console.log("\n========================================");
      console.log("The holder can now deposit bitcoin to this address.");
      console.log("Save the start timestamp - you'll need it for CLI commands.");
      console.log("========================================\n");
    } catch (error) {
      console.error("Error creating policy:", error);
      process.exit(1);
    }
  });
