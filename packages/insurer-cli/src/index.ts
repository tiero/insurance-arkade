#!/usr/bin/env node
import { Command } from "commander";
import {
  createPolicyCommand,
  claimCommand,
  closeCommand,
  completeCloseCommand,
  listPoliciesCommand,
  showPubkeyCommand,
} from "./commands/index.js";

const program = new Command();

program
  .name("insurer")
  .description("Insurance company CLI for managing Bitcoin-backed collateral policies")
  .version("0.1.0");

program.addCommand(showPubkeyCommand);
program.addCommand(createPolicyCommand);
program.addCommand(claimCommand);
program.addCommand(closeCommand);
program.addCommand(completeCloseCommand);
program.addCommand(listPoliciesCommand);

program.parse();
