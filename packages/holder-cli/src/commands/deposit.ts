import { Command } from "commander";
import { hex } from "@scure/base";
import {
  createPolicy,
  createArkProvider,
  createOnchainProvider,
  getServerInfo,
  getChainTip,
  type NetworkType,
} from "@insurance-arkade/core";
import { getOrCreateHolderKey } from "../config/keys.js";

export const depositCommand = new Command("deposit")
  .description("Get deposit instructions for a policy")
  .requiredOption("--insurer-pubkey <hex>", "Insurer's x-only public key in hex")
  .requiredOption("--amount <sats>", "Amount to deposit in satoshis")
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

      // Validate amount
      const amount = BigInt(options.amount);
      if (amount <= 0n) {
        console.error("Error: Amount must be positive.");
        process.exit(1);
      }

      // Load holder key
      console.log("Loading holder key...");
      const { identity, isNew, filePath } = await getOrCreateHolderKey(
        options.keyFile
      );

      if (isNew) {
        console.log(`Generated new holder key: ${filePath}`);
        console.log("IMPORTANT: Back up this file! You need it to recover funds.");
      } else {
        console.log(`Using key: ${filePath}`);
      }

      const holderPubkey = await identity.xOnlyPublicKey();

      // Connect to server
      console.log(`\nConnecting to ${options.server}...`);
      const arkProvider = createArkProvider(options.server);
      const serverInfo = await getServerInfo(arkProvider);

      // Get current block height for CLTV timelocks
      const esploraUrl = options.network === "regtest"
        ? "http://localhost:3000"
        : "https://mempool.space/api";
      const onchainProvider = createOnchainProvider(esploraUrl);
      const currentBlockHeight = await getChainTip(onchainProvider);

      // Create policy to get address
      const network = options.network as NetworkType;
      const policy = createPolicy(
        {
          holderPubkey,
          insurerPubkey,
          serverPubkey: serverInfo.pubkey,
        },
        currentBlockHeight,
        network
      );

      // Output deposit instructions
      console.log("\n========================================");
      console.log("DEPOSIT INSTRUCTIONS");
      console.log("========================================");
      console.log(`\nPolicy Address:`);
      console.log(`  ${policy.address}`);
      console.log(`\nAmount: ${amount} sats`);
      console.log(`\nYour Holder Pubkey:`);
      console.log(`  ${hex.encode(holderPubkey)}`);

      console.log("\n----------------------------------------");
      console.log("HOW TO DEPOSIT");
      console.log("----------------------------------------");
      console.log("1. Send the exact amount to the policy address above");
      console.log("2. Use Arkade boarding to convert on-chain BTC to VTXO");
      console.log("3. Run 'holder status' to verify the deposit");

      console.log("\n----------------------------------------");
      console.log("IMPORTANT NOTES");
      console.log("----------------------------------------");
      console.log("- Keep your key file backed up securely");
      console.log("- Share your holder pubkey with the insurer");
      console.log("- The insurer needs your pubkey to manage the policy");

      console.log("\n========================================");
      console.log("KEY FILE LOCATION");
      console.log("========================================");
      console.log(`  ${filePath}`);
      console.log("\n========================================\n");
    } catch (error) {
      console.error("Error:", error);
      process.exit(1);
    }
  });
