import { RestArkProvider } from "@arkade-os/sdk";
import { hex } from "@scure/base";
import type { ServerInfo } from "../types.js";
import { DEFAULT_CONFIG } from "../constants.js";

/**
 * Creates and initializes an Ark provider connection.
 *
 * @param serverUrl - Arkade server URL (defaults to arkade.computer)
 * @returns Connected RestArkProvider instance
 */
export function createArkProvider(
  serverUrl: string = DEFAULT_CONFIG.serverUrl
): RestArkProvider {
  return new RestArkProvider(serverUrl);
}

/**
 * Gets server information including the server public key.
 *
 * @param provider - Ark provider instance
 * @returns Server info with pubkey as Uint8Array
 */
export async function getServerInfo(
  provider: RestArkProvider
): Promise<ServerInfo> {
  const info = await provider.getInfo();

  // signerPubkey is a compressed pubkey (33 bytes with 02/03 prefix)
  // We need x-only pubkey (32 bytes) for tapscript, so remove the prefix
  const compressedPubkey = hex.decode(info.signerPubkey);
  const xOnlyPubkey = compressedPubkey.slice(1); // Remove the 02/03 prefix

  return {
    pubkey: xOnlyPubkey,
    checkpointTapscript: info.checkpointTapscript,
    network: info.network,
    version: info.version,
  };
}
