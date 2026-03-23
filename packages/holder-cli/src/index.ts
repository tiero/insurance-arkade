#!/usr/bin/env node
import { Command } from "commander";
import {
  statusCommand,
  depositCommand,
  recoverCommand,
  requestCloseCommand,
  showPubkeyCommand,
} from "./commands/index.js";

const program = new Command();

program
  .name("holder")
  .description("Policy holder CLI for managing Bitcoin-backed collateral")
  .version("0.1.0");

program.addCommand(showPubkeyCommand);
program.addCommand(statusCommand);
program.addCommand(depositCommand);
program.addCommand(recoverCommand);
program.addCommand(requestCloseCommand);

program.parse();
