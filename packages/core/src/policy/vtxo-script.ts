import { VtxoScript } from "@arkade-os/sdk";
import type { PolicyScripts } from "../types.js";

/**
 * Creates a VtxoScript from the five policy script leaves.
 * The order of leaves determines their indices in the taproot tree:
 * - Index 0: forfeit (3-of-3)
 * - Index 1: insurerClaim (2-of-2)
 * - Index 2: holderRecovery (2-of-2 + CSV)
 * - Index 3: onchainCoop (2-of-2 + CSV)
 * - Index 4: insurerFinal (1-of-1 + CSV)
 *
 * @param scripts - The five script leaves from buildPolicyScripts()
 * @returns VtxoScript instance for address derivation and spending
 */
export function createVtxoScript(scripts: PolicyScripts): VtxoScript {
  return new VtxoScript([
    scripts.forfeit,
    scripts.insurerClaim,
    scripts.holderRecovery,
    scripts.onchainCoop,
    scripts.insurerFinal,
  ]);
}
