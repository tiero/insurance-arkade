import type { VtxoScript } from "@arkade-os/sdk";

/**
 * Public keys required to construct a policy.
 * All keys are x-only (32 bytes) as Uint8Array.
 */
export interface PolicyKeys {
  holderPubkey: Uint8Array;
  insurerPubkey: Uint8Array;
  serverPubkey: Uint8Array;
}

/**
 * Individual tapscript leaves for the policy.
 */
export interface PolicyScripts {
  /** Leaf 0: holder + insurer + server (3-of-3, no timelock) */
  forfeit: Uint8Array;
  /** Leaf 1: insurer + server (2-of-2, no timelock) */
  insurerClaim: Uint8Array;
  /** Leaf 2: holder + server (2-of-2, CLTV currentBlock + 144) */
  holderRecovery: Uint8Array;
  /** Leaf 3: holder + insurer (2-of-2, CLTV currentBlock + 144, no server) */
  onchainCoop: Uint8Array;
  /** Leaf 4: insurer only (1-of-1, CLTV currentBlock + 52704) */
  insurerFinal: Uint8Array;
}

/**
 * Complete policy object containing all derived data.
 */
export interface Policy {
  keys: PolicyKeys;
  address: string;
  vtxoScript: VtxoScript;
  scripts: PolicyScripts;
  pkScript: Uint8Array;
}

/**
 * VTXO state for a policy.
 */
export interface PolicyVtxo {
  txid: string;
  vout: number;
  value: bigint;
  blockHeight?: number;
  spent: boolean;
  spentBy?: {
    txid: string;
    leafIndex: number;
  };
}

/**
 * Network type for address derivation.
 */
export type NetworkType = "bitcoin" | "regtest";

/**
 * Transaction input prepared for spending.
 */
export interface PolicyInput {
  txid: string;
  vout: number;
  value: bigint;
  tapLeafScript: unknown;
  tapTree: unknown;
}

/**
 * Transaction output specification.
 */
export interface PolicyOutput {
  amount: bigint;
  script: Uint8Array;
}

/**
 * Result of building an offchain transaction.
 */
export interface BuiltTransaction {
  arkTx: unknown;
  checkpoints: unknown[];
  inputs: PolicyInput[];
  outputs: PolicyOutput[];
}

/**
 * Server information returned from getInfo().
 */
export interface ServerInfo {
  pubkey: Uint8Array;
  checkpointTapscript: string;
  network: string;
  version: string;
}

/**
 * Leaf indices for transaction building.
 */
export const LEAF_INDEX = {
  FORFEIT: 0,
  INSURER_CLAIM: 1,
  HOLDER_RECOVERY: 2,
  ONCHAIN_COOP: 3,
  INSURER_FINAL: 4,
} as const;

export type LeafIndex = (typeof LEAF_INDEX)[keyof typeof LEAF_INDEX];
