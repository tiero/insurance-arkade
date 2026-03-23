import { Command } from "commander";
import { hex } from "@scure/base";
import { getOrCreateHolderKey } from "../config/keys.js";

export const showPubkeyCommand = new Command("show-pubkey")
  .description("Display holder's public key (share this with the insurer)")
  .option("--key-file <path>", "Path to holder key file")
  .action(async (options) => {
    try {
      const { identity, isNew, filePath } = await getOrCreateHolderKey(
        options.keyFile
      );

      if (isNew) {
        console.log(`Generated new holder key: ${filePath}`);
        console.log("IMPORTANT: Back up this file!\n");
      }

      const pubkey = await identity.xOnlyPublicKey();

      console.log("========================================");
      console.log("HOLDER PUBLIC KEY");
      console.log("========================================");
      console.log(`\n${hex.encode(pubkey)}\n`);
      console.log("========================================");
      console.log("Share this pubkey with the insurer.");
      console.log("They need it to create your policy address.");
      console.log(`\nKey file: ${filePath}`);
      console.log("========================================\n");
    } catch (error) {
      console.error("Error:", error);
      process.exit(1);
    }
  });
