import { Command } from "commander";
import { hex } from "@scure/base";
import {
  createArkProvider,
  createIndexerProvider,
  getServerInfo,
} from "@insurance-arkade/core";
import { getOrCreateInsurerKey, getKeyFilePathForExport } from "../config/keys.js";

export const listPoliciesCommand = new Command("list-policies")
  .description("Show insurer key info and export path")
  .option("--key-file <path>", "Path to insurer key file")
  .option("--server <url>", "Arkade server URL", "https://arkade.computer")
  .action(async (options) => {
    try {
      // Load insurer key
      const { identity, filePath } = await getOrCreateInsurerKey(
        options.keyFile
      );
      const insurerPubkey = await identity.xOnlyPublicKey();

      // Get server info
      console.log(`Connecting to ${options.server}...`);
      const arkProvider = createArkProvider(options.server);
      const serverInfo = await getServerInfo(arkProvider);

      console.log("\n========================================");
      console.log("INSURER KEY INFO");
      console.log("========================================");
      console.log(`\nKey File: ${filePath}`);
      console.log(`Public Key: ${hex.encode(insurerPubkey)}`);
      console.log(`\nServer: ${options.server}`);
      console.log(`Server Pubkey: ${hex.encode(serverInfo.pubkey)}`);
      console.log(`Network: ${serverInfo.network}`);

      // Export info
      const exportPath = getKeyFilePathForExport();
      if (exportPath) {
        console.log("\n========================================");
        console.log("BACKUP INSTRUCTIONS");
        console.log("========================================");
        console.log(`\nTo backup your key, copy this file:`);
        console.log(`  ${exportPath}`);
        console.log(`\nTo restore on another machine:`);
        console.log(`  insurer create-policy --key-file <path-to-backup>`);
      }

      console.log("\n========================================");
      console.log("Note: Policy tracking requires holder pubkeys.");
      console.log("Use 'create-policy' with each holder's pubkey to");
      console.log("generate and track specific policy addresses.");
      console.log("========================================\n");
    } catch (error) {
      console.error("Error:", error);
      process.exit(1);
    }
  });
