import { Command } from "commander";
import { hex } from "@scure/base";
import { getOrCreateInsurerKey } from "../config/keys.js";

export const showPubkeyCommand = new Command("show-pubkey")
  .description("Display insurer's public key (share this with policy holders)")
  .option("--key-file <path>", "Path to insurer key file")
  .action(async (options) => {
    try {
      const { identity, isNew, filePath } = await getOrCreateInsurerKey(
        options.keyFile
      );

      if (isNew) {
        console.log(`Generated new insurer key: ${filePath}`);
        console.log("IMPORTANT: Back up this file!\n");
      }

      const pubkey = await identity.xOnlyPublicKey();

      console.log("========================================");
      console.log("INSURER PUBLIC KEY");
      console.log("========================================");
      console.log(`\n${hex.encode(pubkey)}\n`);
      console.log("========================================");
      console.log("Share this pubkey with policy holders.");
      console.log("They need it to create deposit addresses.");
      console.log(`\nKey file: ${filePath}`);
      console.log("========================================\n");
    } catch (error) {
      console.error("Error:", error);
      process.exit(1);
    }
  });
