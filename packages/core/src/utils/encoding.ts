import { hex, base64 } from "@scure/base";

/**
 * Encode bytes to hex string.
 */
export function toHex(bytes: Uint8Array): string {
  return hex.encode(bytes);
}

/**
 * Decode hex string to bytes.
 */
export function fromHex(hexStr: string): Uint8Array {
  return hex.decode(hexStr);
}

/**
 * Encode bytes to base64 string.
 */
export function toBase64(bytes: Uint8Array): string {
  return base64.encode(bytes);
}

/**
 * Decode base64 string to bytes.
 */
export function fromBase64(b64Str: string): Uint8Array {
  return base64.decode(b64Str);
}

/**
 * Format a VTXO ID from txid and vout.
 */
export function formatVtxoId(txid: string, vout: number): string {
  return `${txid}:${vout}`;
}

/**
 * Parse a VTXO ID into txid and vout.
 */
export function parseVtxoId(vtxoId: string): { txid: string; vout: number } {
  const parts = vtxoId.split(":");
  if (parts.length !== 2) {
    throw new Error(`Invalid VTXO ID format: ${vtxoId}`);
  }
  return {
    txid: parts[0],
    vout: parseInt(parts[1], 10),
  };
}
