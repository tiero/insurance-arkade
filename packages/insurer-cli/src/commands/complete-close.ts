import { Command } from "commander";
import { base64 } from "@scure/base";
import {
  createArkProvider,
  signPsbt,
  signCheckpoints,
  submitTransaction,
  finalizeTransaction,
} from "@insurance-arkade/core";
import { getOrCreateInsurerKey } from "../config/keys.js";

export const completeCloseCommand = new Command("complete-close")
  .description("Complete a cooperative close by signing holder's PSBT and submitting to server")
  .requiredOption("--psbt <base64>", "Holder's partially signed PSBT (base64)")
  .requiredOption("--checkpoint <base64>", "Checkpoint PSBT (base64)")
  .option("--key-file <path>", "Path to insurer key file")
  .option("--server <url>", "Arkade server URL", "https://arkade.computer")
  .action(async (options) => {
    try {
      // Load insurer key
      console.log("Loading insurer key...");
      const { identity, filePath } = await getOrCreateInsurerKey(
        options.keyFile
      );
      console.log(`Using key: ${filePath}`);

      // Connect to Ark provider
      console.log(`\nConnecting to ${options.server}...`);
      const arkProvider = createArkProvider(options.server);

      // Decode PSBTs
      const holderPsbt = base64.decode(options.psbt);
      const checkpointPsbt = base64.decode(options.checkpoint);

      // Sign the PSBT with insurer key
      console.log("Adding insurer signature to PSBT...");
      const signedPsbt = await signPsbt(holderPsbt, identity);

      // Submit to server
      console.log("Submitting to server...");
      const { arkTxid, signedCheckpointTxs } = await submitTransaction(
        arkProvider,
        signedPsbt,
        [checkpointPsbt]
      );

      console.log(`Ark TxID: ${arkTxid}`);

      // Sign and finalize checkpoints
      console.log("Signing checkpoints...");
      const finalCheckpoints = await signCheckpoints(
        signedCheckpointTxs,
        identity
      );

      console.log("Finalizing transaction...");
      await finalizeTransaction(arkProvider, arkTxid, finalCheckpoints);

      console.log("\n========================================");
      console.log("COOPERATIVE CLOSE SUCCESSFUL");
      console.log("========================================");
      console.log(`Ark TxID: ${arkTxid}`);
      console.log("Funds have been returned to the holder.");
      console.log("========================================\n");
    } catch (error) {
      console.error("Error completing close:", error);
      process.exit(1);
    }
  });
