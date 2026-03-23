// Types
export type {
  PolicyKeys,
  PolicyScripts,
  Policy,
  PolicyVtxo,
  NetworkType,
  PolicyInput,
  PolicyOutput,
  BuiltTransaction,
  ServerInfo,
  LeafIndex,
} from "./types.js";

export { LEAF_INDEX } from "./types.js";

// Constants
export { EXIT_DELAY_SECONDS, INSURER_FINAL_SECONDS, DEFAULT_CONFIG, KEY_STORAGE_DIR } from "./constants.js";

// Policy functions
export {
  buildPolicyScripts,
  createVtxoScript,
  getPolicyAddress,
  createPolicy,
} from "./policy/index.js";

// Provider functions
export {
  createArkProvider,
  getServerInfo,
  createIndexerProvider,
  getPolicyVtxos,
  getVtxosByScript,
  createOnchainProvider,
  getChainTip,
} from "./providers/index.js";

// Transaction builders
export { buildClaimTx } from "./transactions/claim.js";
export { buildRecoveryTx } from "./transactions/recovery.js";
export { buildForfeitTx } from "./transactions/forfeit.js";

// Utilities
export {
  toHex,
  fromHex,
  toBase64,
  fromBase64,
  formatVtxoId,
  parseVtxoId,
  signPsbt,
  submitTransaction,
  finalizeTransaction,
  signCheckpoints,
} from "./utils/index.js";

// Re-export useful SDK types
export { SingleKey, VtxoScript, networks, EsploraProvider } from "@arkade-os/sdk";
export type { RestArkProvider, RestIndexerProvider } from "@arkade-os/sdk";
export { hex, base64 } from "@scure/base";
