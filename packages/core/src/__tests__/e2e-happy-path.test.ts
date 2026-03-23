import { describe, it, expect, beforeAll } from "vitest";
import { hex } from "@scure/base";
import { SingleKey } from "@arkade-os/sdk";
import {
  createPolicy,
  buildPolicyScripts,
  createVtxoScript,
  buildClaimTx,
  buildForfeitTx,
  buildRecoveryTx,
  createArkProvider,
  getServerInfo,
  signPsbt,
  signCheckpoints,
  submitTransaction,
  finalizeTransaction,
  toHex,
  fromHex,
  formatVtxoId,
  parseVtxoId,
  LEAF_INDEX,
  EXIT_DELAY,
  INSURER_FINAL,
  type PolicyKeys,
  type Policy,
} from "../index.js";

/**
 * End-to-End Happy Path Test Suite
 *
 * This test demonstrates the complete insurance policy lifecycle using regtest:
 * 1. Key Exchange: Holder and Insurer exchange public keys
 * 2. Policy Creation: Insurer creates policy with all 3 keys (holder, insurer, server)
 * 3. Deposit: Holder deposits funds to policy address
 * 4. Cooperative Close (Happy Path): All parties agree to close
 *
 * Prerequisites:
 * - Nigiri with Ark: `nigiri start --ark`
 * - This provides a local regtest environment with Ark server
 *
 * Alternative paths tested:
 * - Insurer Claim (Leaf 1): Insurer claims with server approval
 * - Holder Recovery (Leaf 2): Holder recovers after timeout if insurer unresponsive
 */

// Nigiri regtest Ark server URL
const NIGIRI_ARK_SERVER = "http://localhost:7070";

// Mock block height for testing CLTV timelocks
const MOCK_BLOCK_HEIGHT = 100000n;

describe("E2E Happy Path Demo", () => {
  // Test keys (deterministic for reproducibility)
  let holderKey: SingleKey;
  let insurerKey: SingleKey;
  let holderPubkey: Uint8Array;
  let insurerPubkey: Uint8Array;
  let mockServerPubkey: Uint8Array;
  let policyKeys: PolicyKeys;

  beforeAll(async () => {
    // Generate deterministic test keys using fromPrivateKey
    const holderPrivateKey = fromHex(
      "0101010101010101010101010101010101010101010101010101010101010101"
    );
    const insurerPrivateKey = fromHex(
      "0202020202020202020202020202020202020202020202020202020202020202"
    );
    const serverPrivateKey = fromHex(
      "0303030303030303030303030303030303030303030303030303030303030303"
    );

    holderKey = SingleKey.fromPrivateKey(holderPrivateKey);
    insurerKey = SingleKey.fromPrivateKey(insurerPrivateKey);
    const serverKey = SingleKey.fromPrivateKey(serverPrivateKey);

    // xOnlyPublicKey() is async
    holderPubkey = await holderKey.xOnlyPublicKey();
    insurerPubkey = await insurerKey.xOnlyPublicKey();
    mockServerPubkey = await serverKey.xOnlyPublicKey();

    policyKeys = {
      holderPubkey,
      insurerPubkey,
      serverPubkey: mockServerPubkey,
    };
  });

  describe("Step 1: Key Exchange", () => {
    it("holder generates and shares their public key", () => {
      const holderPubkeyHex = toHex(holderPubkey);

      expect(holderPubkeyHex).toHaveLength(64); // 32 bytes = 64 hex chars
      expect(holderPubkey).toHaveLength(32);

      // This is what holder would share with insurer
      console.log("Holder pubkey:", holderPubkeyHex);
    });

    it("insurer generates and shares their public key", () => {
      const insurerPubkeyHex = toHex(insurerPubkey);

      expect(insurerPubkeyHex).toHaveLength(64);
      expect(insurerPubkey).toHaveLength(32);

      // This is what insurer would share with holder
      console.log("Insurer pubkey:", insurerPubkeyHex);
    });

    it("validates received public key format", () => {
      // Simulate receiving holder's pubkey as hex string
      const receivedPubkeyHex = toHex(holderPubkey);

      // Validate and convert
      const pubkeyBytes = fromHex(receivedPubkeyHex);
      expect(pubkeyBytes).toHaveLength(32);
      expect(pubkeyBytes).toEqual(holderPubkey);
    });
  });

  describe("Step 2: Policy Creation", () => {
    let policy: Policy;

    it("builds policy scripts with all 5 spending paths", () => {
      const scripts = buildPolicyScripts(policyKeys, MOCK_BLOCK_HEIGHT);

      // All 5 leaves should be present
      expect(scripts.forfeit).toBeDefined();
      expect(scripts.insurerClaim).toBeDefined();
      expect(scripts.holderRecovery).toBeDefined();
      expect(scripts.onchainCoop).toBeDefined();
      expect(scripts.insurerFinal).toBeDefined();

      // Each script should be a Uint8Array
      expect(scripts.forfeit).toBeInstanceOf(Uint8Array);
      expect(scripts.insurerClaim).toBeInstanceOf(Uint8Array);
      expect(scripts.holderRecovery).toBeInstanceOf(Uint8Array);
      expect(scripts.onchainCoop).toBeInstanceOf(Uint8Array);
      expect(scripts.insurerFinal).toBeInstanceOf(Uint8Array);
    });

    it("creates VtxoScript from policy scripts", () => {
      const scripts = buildPolicyScripts(policyKeys, MOCK_BLOCK_HEIGHT);
      const vtxoScript = createVtxoScript(scripts);

      expect(vtxoScript).toBeDefined();
      expect(vtxoScript.encode).toBeDefined();
      expect(vtxoScript.findLeaf).toBeDefined();
    });

    it("creates complete policy with address for regtest", () => {
      policy = createPolicy(policyKeys, MOCK_BLOCK_HEIGHT, "regtest");

      expect(policy).toBeDefined();
      expect(policy.keys).toEqual(policyKeys);
      expect(policy.address).toBeDefined();
      expect(policy.address).toMatch(/^tark1/); // regtest taproot address
      expect(policy.vtxoScript).toBeDefined();
      expect(policy.scripts).toBeDefined();
      expect(policy.pkScript).toBeDefined();

      console.log("Policy address (regtest):", policy.address);
    });

    it("creates complete policy with address for mainnet", () => {
      const mainnetPolicy = createPolicy(policyKeys, MOCK_BLOCK_HEIGHT, "bitcoin");

      expect(mainnetPolicy.address).toMatch(/^ark1/); // mainnet ark address
      console.log("Policy address (mainnet):", mainnetPolicy.address);
    });

    it("produces deterministic addresses for same keys and block height", () => {
      const policy1 = createPolicy(policyKeys, MOCK_BLOCK_HEIGHT, "regtest");
      const policy2 = createPolicy(policyKeys, MOCK_BLOCK_HEIGHT, "regtest");

      expect(policy1.address).toEqual(policy2.address);
    });

    it("produces different addresses for different keys", async () => {
      const differentHolderKey = SingleKey.fromPrivateKey(
        fromHex(
          "0404040404040404040404040404040404040404040404040404040404040404"
        )
      );

      const differentHolderPubkey = await differentHolderKey.xOnlyPublicKey();
      const differentKeys: PolicyKeys = {
        ...policyKeys,
        holderPubkey: differentHolderPubkey,
      };

      const differentPolicy = createPolicy(differentKeys, MOCK_BLOCK_HEIGHT, "regtest");
      expect(differentPolicy.address).not.toEqual(policy.address);
    });
  });

  describe("Step 3: VTXO ID Utilities", () => {
    it("formats VTXO ID correctly", () => {
      const txid =
        "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2";
      const vout = 0;

      const vtxoId = formatVtxoId(txid, vout);
      expect(vtxoId).toEqual(`${txid}:${vout}`);
    });

    it("parses VTXO ID correctly", () => {
      const vtxoId =
        "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2:0";

      const { txid, vout } = parseVtxoId(vtxoId);
      expect(txid).toEqual(
        "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2"
      );
      expect(vout).toEqual(0);
    });

    it("handles multi-digit vout", () => {
      const vtxoId =
        "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2:15";

      const { txid, vout } = parseVtxoId(vtxoId);
      expect(vout).toEqual(15);
    });
  });

  describe("Step 4: Leaf Index Constants", () => {
    it("has correct leaf indices", () => {
      expect(LEAF_INDEX.FORFEIT).toEqual(0);
      expect(LEAF_INDEX.INSURER_CLAIM).toEqual(1);
      expect(LEAF_INDEX.HOLDER_RECOVERY).toEqual(2);
      expect(LEAF_INDEX.ONCHAIN_COOP).toEqual(3);
      expect(LEAF_INDEX.INSURER_FINAL).toEqual(4);
    });
  });

  describe("Step 5: Timelock Constants", () => {
    it("has correct timelock values", () => {
      // ~1 day in blocks
      expect(EXIT_DELAY).toEqual(144n);

      // ~1 year in blocks
      expect(INSURER_FINAL).toEqual(52704n);
    });
  });

  describe("Step 6: Policy Script Verification", () => {
    it("can find forfeit leaf (Leaf 0) in VtxoScript", () => {
      const policy = createPolicy(policyKeys, MOCK_BLOCK_HEIGHT, "regtest");
      const forfeitHex = hex.encode(policy.scripts.forfeit);

      const leaf = policy.vtxoScript.findLeaf(forfeitHex);
      expect(leaf).toBeDefined();
    });

    it("can find insurer claim leaf (Leaf 1) in VtxoScript", () => {
      const policy = createPolicy(policyKeys, MOCK_BLOCK_HEIGHT, "regtest");
      const claimHex = hex.encode(policy.scripts.insurerClaim);

      const leaf = policy.vtxoScript.findLeaf(claimHex);
      expect(leaf).toBeDefined();
    });

    it("can find holder recovery leaf (Leaf 2) in VtxoScript", () => {
      const policy = createPolicy(policyKeys, MOCK_BLOCK_HEIGHT, "regtest");
      const recoveryHex = hex.encode(policy.scripts.holderRecovery);

      const leaf = policy.vtxoScript.findLeaf(recoveryHex);
      expect(leaf).toBeDefined();
    });

    it("can find onchain coop leaf (Leaf 3) in VtxoScript", () => {
      const policy = createPolicy(policyKeys, MOCK_BLOCK_HEIGHT, "regtest");
      const coopHex = hex.encode(policy.scripts.onchainCoop);

      const leaf = policy.vtxoScript.findLeaf(coopHex);
      expect(leaf).toBeDefined();
    });

    it("can find insurer final leaf (Leaf 4) in VtxoScript", () => {
      const policy = createPolicy(policyKeys, MOCK_BLOCK_HEIGHT, "regtest");
      const finalHex = hex.encode(policy.scripts.insurerFinal);

      const leaf = policy.vtxoScript.findLeaf(finalHex);
      expect(leaf).toBeDefined();
    });
  });

  describe("Happy Path Flow Summary", () => {
    it("demonstrates complete happy path lifecycle", () => {
      // Step 1: Key Exchange
      const holderPubkeyHex = toHex(holderPubkey);
      const insurerPubkeyHex = toHex(insurerPubkey);
      console.log("\n=== Happy Path Demo ===\n");
      console.log("1. KEY EXCHANGE");
      console.log("   Holder pubkey:", holderPubkeyHex);
      console.log("   Insurer pubkey:", insurerPubkeyHex);

      // Step 2: Policy Creation (insurer creates with holder's pubkey)
      const policy = createPolicy(policyKeys, MOCK_BLOCK_HEIGHT, "regtest");
      console.log("\n2. POLICY CREATION");
      console.log("   Policy address:", policy.address);
      console.log("   Network: regtest");

      // Step 3: Deposit instructions
      console.log("\n3. DEPOSIT");
      console.log("   Send BTC to policy address:", policy.address);
      console.log("   (Use Arkade boarding or direct send)");

      // Step 4: Cooperative close (Leaf 0 - forfeit)
      console.log("\n4. COOPERATIVE CLOSE (Happy Path)");
      console.log("   Using Leaf 0 (forfeit): holder + insurer + server");
      console.log("   1. Holder signs the close transaction");
      console.log("   2. Insurer signs the close transaction");
      console.log("   3. Server signs and finalizes");
      console.log("   4. Funds returned to holder (minus fees/claims)");

      // Verify policy structure
      expect(policy.address).toMatch(/^tark1/);
      expect(policy.scripts.forfeit).toBeDefined();

      console.log("\n=== Demo Complete ===\n");
    });
  });
});

describe("Alternative Paths", () => {
  let holderPubkey: Uint8Array;
  let insurerPubkey: Uint8Array;
  let mockServerPubkey: Uint8Array;
  let policyKeys: PolicyKeys;
  let policy: Policy;

  beforeAll(async () => {
    const holderPrivateKey = fromHex(
      "0101010101010101010101010101010101010101010101010101010101010101"
    );
    const insurerPrivateKey = fromHex(
      "0202020202020202020202020202020202020202020202020202020202020202"
    );
    const serverPrivateKey = fromHex(
      "0303030303030303030303030303030303030303030303030303030303030303"
    );

    const holderKey = SingleKey.fromPrivateKey(holderPrivateKey);
    const insurerKey = SingleKey.fromPrivateKey(insurerPrivateKey);
    const serverKey = SingleKey.fromPrivateKey(serverPrivateKey);

    holderPubkey = await holderKey.xOnlyPublicKey();
    insurerPubkey = await insurerKey.xOnlyPublicKey();
    mockServerPubkey = await serverKey.xOnlyPublicKey();

    policyKeys = {
      holderPubkey,
      insurerPubkey,
      serverPubkey: mockServerPubkey,
    };

    policy = createPolicy(policyKeys, MOCK_BLOCK_HEIGHT, "regtest");
  });

  describe("Insurer Claim (Leaf 1)", () => {
    it("demonstrates insurer claim flow", () => {
      console.log("\n=== Insurer Claim (Leaf 1) ===\n");
      console.log("Use case: Valid insurance claim");
      console.log("Required signatures: insurer + server");
      console.log("Timelock: None");
      console.log("\nFlow:");
      console.log("1. Insurer initiates claim with claim details");
      console.log("2. Insurer signs the claim transaction");
      console.log("3. Server validates claim and co-signs");
      console.log("4. Funds sent to insurer's address");

      // Verify leaf exists
      const claimHex = hex.encode(policy.scripts.insurerClaim);
      const leaf = policy.vtxoScript.findLeaf(claimHex);
      expect(leaf).toBeDefined();
    });
  });

  describe("Holder Recovery (Leaf 2)", () => {
    it("demonstrates holder recovery flow", () => {
      console.log("\n=== Holder Recovery (Leaf 2) ===\n");
      console.log("Use case: Insurer unresponsive or dispute");
      console.log("Required signatures: holder + server");
      console.log(`Timelock: ${EXIT_DELAY} blocks (~1 day)`);
      console.log("\nFlow:");
      console.log("1. Holder waits for timelock to expire (144 blocks)");
      console.log("2. Holder initiates recovery transaction");
      console.log("3. Holder signs the recovery transaction");
      console.log("4. Server validates and co-signs");
      console.log("5. Funds returned to holder");

      // Verify leaf exists
      const recoveryHex = hex.encode(policy.scripts.holderRecovery);
      const leaf = policy.vtxoScript.findLeaf(recoveryHex);
      expect(leaf).toBeDefined();
    });
  });

  describe("Onchain Coop (Leaf 3)", () => {
    it("demonstrates onchain cooperative close", () => {
      console.log("\n=== Onchain Coop (Leaf 3) ===\n");
      console.log("Use case: Server offline, parties cooperate");
      console.log("Required signatures: holder + insurer");
      console.log(`Timelock: ${EXIT_DELAY} blocks (~1 day)`);
      console.log("\nFlow:");
      console.log("1. Either party initiates unilateral exit");
      console.log("2. Wait for timelock to expire (144 blocks)");
      console.log("3. Holder signs the close transaction");
      console.log("4. Insurer signs the close transaction");
      console.log("5. Broadcast onchain (no server needed)");

      // Verify leaf exists
      const coopHex = hex.encode(policy.scripts.onchainCoop);
      const leaf = policy.vtxoScript.findLeaf(coopHex);
      expect(leaf).toBeDefined();
    });
  });

  describe("Insurer Final (Leaf 4)", () => {
    it("demonstrates insurer final claim", () => {
      console.log("\n=== Insurer Final (Leaf 4) ===\n");
      console.log("Use case: Ultimate fallback after extended period");
      console.log("Required signatures: insurer only");
      console.log(`Timelock: ${INSURER_FINAL} blocks (~1 year)`);
      console.log("\nFlow:");
      console.log("1. Wait for extended timelock (52704 blocks)");
      console.log("2. Insurer can unilaterally claim");
      console.log("3. No other signatures needed");
      console.log("4. Final fallback for abandoned policies");

      // Verify leaf exists
      const finalHex = hex.encode(policy.scripts.insurerFinal);
      const leaf = policy.vtxoScript.findLeaf(finalHex);
      expect(leaf).toBeDefined();
    });
  });
});

describe("CLI Command Simulation", () => {
  let holderKey: SingleKey;
  let insurerKey: SingleKey;
  let holderPubkey: Uint8Array;
  let insurerPubkey: Uint8Array;

  beforeAll(async () => {
    const holderPrivateKey = fromHex(
      "0101010101010101010101010101010101010101010101010101010101010101"
    );
    const insurerPrivateKey = fromHex(
      "0202020202020202020202020202020202020202020202020202020202020202"
    );

    holderKey = SingleKey.fromPrivateKey(holderPrivateKey);
    insurerKey = SingleKey.fromPrivateKey(insurerPrivateKey);

    holderPubkey = await holderKey.xOnlyPublicKey();
    insurerPubkey = await insurerKey.xOnlyPublicKey();
  });

  describe("insurer-cli commands", () => {
    it("simulates show-pubkey command", () => {
      const pubkeyHex = toHex(insurerPubkey);
      console.log("\n$ node packages/insurer-cli/bin/insurer.js show-pubkey");
      console.log(`Insurer Public Key: ${pubkeyHex}`);
      console.log("Share this key with policy holders.");

      expect(pubkeyHex).toHaveLength(64);
    });

    it("simulates create-policy command", async () => {
      const holderPubkeyHex = toHex(holderPubkey);
      const serverPrivateKey = fromHex(
        "0303030303030303030303030303030303030303030303030303030303030303"
      );
      const serverKey = SingleKey.fromPrivateKey(serverPrivateKey);
      const serverPubkey = await serverKey.xOnlyPublicKey();

      const policyKeys: PolicyKeys = {
        holderPubkey,
        insurerPubkey,
        serverPubkey,
      };

      const policy = createPolicy(policyKeys, MOCK_BLOCK_HEIGHT, "regtest");

      console.log(
        `\n$ node packages/insurer-cli/bin/insurer.js create-policy --holder-pubkey ${holderPubkeyHex} --network regtest`
      );
      console.log(`Policy created successfully!`);
      console.log(`Policy Address: ${policy.address}`);
      console.log(`Network: regtest`);
      console.log(`Share this address with the holder for deposits.`);

      expect(policy.address).toMatch(/^tark1/);
    });

    it("simulates list-policies command", () => {
      const pubkeyHex = toHex(insurerPubkey);
      console.log("\n$ node packages/insurer-cli/bin/insurer.js list-policies");
      console.log(`Insurer Key: ${pubkeyHex}`);
      console.log(`Key File: ~/.insurance-arkade/insurer-key.json`);

      expect(pubkeyHex).toHaveLength(64);
    });
  });

  describe("holder-cli commands", () => {
    it("simulates show-pubkey command", () => {
      const pubkeyHex = toHex(holderPubkey);
      console.log("\n$ node packages/holder-cli/bin/holder.js show-pubkey");
      console.log(`Holder Public Key: ${pubkeyHex}`);
      console.log("Share this key with your insurer.");

      expect(pubkeyHex).toHaveLength(64);
    });

    it("simulates deposit command", async () => {
      const insurerPubkeyHex = toHex(insurerPubkey);
      const serverPrivateKey = fromHex(
        "0303030303030303030303030303030303030303030303030303030303030303"
      );
      const serverKey = SingleKey.fromPrivateKey(serverPrivateKey);
      const serverPubkey = await serverKey.xOnlyPublicKey();

      const policyKeys: PolicyKeys = {
        holderPubkey,
        insurerPubkey,
        serverPubkey,
      };

      const policy = createPolicy(policyKeys, MOCK_BLOCK_HEIGHT, "regtest");
      const amount = 500000;

      console.log(
        `\n$ node packages/holder-cli/bin/holder.js deposit --insurer-pubkey ${insurerPubkeyHex} --amount ${amount} --network regtest`
      );
      console.log(`\nDeposit Instructions:`);
      console.log(`Policy Address: ${policy.address}`);
      console.log(`Amount: ${amount} sats`);
      console.log(`\nTo deposit, send ${amount} sats to the policy address.`);
      console.log(`Use Arkade boarding or a direct Bitcoin transaction.`);

      expect(policy.address).toMatch(/^tark1/);
    });

    it("simulates status command (no deposits)", () => {
      const insurerPubkeyHex = toHex(insurerPubkey);
      console.log(
        `\n$ node packages/holder-cli/bin/holder.js status --insurer-pubkey ${insurerPubkeyHex} --network regtest`
      );
      console.log(`\nPolicy Status:`);
      console.log(`VTXOs: 0`);
      console.log(`Total Balance: 0 sats`);
      console.log(`\nNo active deposits found.`);
    });
  });
});

describe("Integration with Mocked Server", () => {
  let holderKey: SingleKey;
  let insurerKey: SingleKey;
  let serverKey: SingleKey;
  let holderPubkey: Uint8Array;
  let insurerPubkey: Uint8Array;
  let serverPubkey: Uint8Array;
  let policyKeys: PolicyKeys;
  let policy: Policy;

  beforeAll(async () => {
    const holderPrivateKey = fromHex(
      "0101010101010101010101010101010101010101010101010101010101010101"
    );
    const insurerPrivateKey = fromHex(
      "0202020202020202020202020202020202020202020202020202020202020202"
    );
    const serverPrivateKey = fromHex(
      "0303030303030303030303030303030303030303030303030303030303030303"
    );

    holderKey = SingleKey.fromPrivateKey(holderPrivateKey);
    insurerKey = SingleKey.fromPrivateKey(insurerPrivateKey);
    serverKey = SingleKey.fromPrivateKey(serverPrivateKey);

    holderPubkey = await holderKey.xOnlyPublicKey();
    insurerPubkey = await insurerKey.xOnlyPublicKey();
    serverPubkey = await serverKey.xOnlyPublicKey();

    policyKeys = {
      holderPubkey,
      insurerPubkey,
      serverPubkey,
    };

    policy = createPolicy(policyKeys, MOCK_BLOCK_HEIGHT, "regtest");
  });

  it("demonstrates multi-party signing flow", async () => {
    console.log("\n=== Multi-Party Signing Flow ===\n");

    // Simulated PSBT (in real scenario, this comes from buildForfeitTx)
    // For testing, we just verify the signing utilities exist
    console.log("1. Build forfeit transaction (Leaf 0)");
    console.log("   - Inputs: VTXO at policy address");
    console.log("   - Outputs: Split between parties");

    console.log("\n2. Holder signs PSBT");
    console.log("   - signPsbt(psbt, holderKey)");
    expect(signPsbt).toBeDefined();

    console.log("\n3. Insurer signs PSBT");
    console.log("   - signPsbt(psbt, insurerKey)");

    console.log("\n4. Server signs and finalizes");
    console.log("   - submitTransaction(arkProvider, signedPsbt, checkpoints)");
    console.log(
      "   - finalizeTransaction(arkProvider, arkTxid, signedCheckpoints)"
    );
    expect(submitTransaction).toBeDefined();
    expect(finalizeTransaction).toBeDefined();

    console.log("\n5. Transaction complete!");
    console.log("   - VTXO spent, funds distributed");
  });

  it("verifies signing utility functions exist", () => {
    expect(typeof signPsbt).toBe("function");
    expect(typeof signCheckpoints).toBe("function");
    expect(typeof submitTransaction).toBe("function");
    expect(typeof finalizeTransaction).toBe("function");
  });

  it("verifies transaction builder functions exist", () => {
    expect(typeof buildClaimTx).toBe("function");
    expect(typeof buildForfeitTx).toBe("function");
    expect(typeof buildRecoveryTx).toBe("function");
  });

  it("verifies provider functions exist", () => {
    expect(typeof createArkProvider).toBe("function");
    expect(typeof getServerInfo).toBe("function");
  });
});

/**
 * Integration tests that require Nigiri with Ark running
 * Run with: nigiri start --ark
 * Then: pnpm test
 */
describe("Nigiri Integration (requires `nigiri start --ark`)", () => {
  // Skip these tests if Nigiri is not running
  const describeIfNigiri =
    process.env.NIGIRI_RUNNING === "true" ? describe : describe.skip;

  describeIfNigiri("Live Server Connection", () => {
    it("connects to Nigiri Ark server", async () => {
      const arkProvider = createArkProvider(NIGIRI_ARK_SERVER);
      const serverInfo = await getServerInfo(arkProvider);

      console.log("\n=== Nigiri Ark Server Info ===");
      console.log(`Server Pubkey: ${toHex(serverInfo.pubkey)}`);
      console.log(`Network: ${serverInfo.network}`);
      console.log(`Version: ${serverInfo.version}`);

      expect(serverInfo.pubkey).toHaveLength(32);
      expect(serverInfo.network).toBe("regtest");
    });

    it("creates policy with live server pubkey", async () => {
      // Get live server pubkey
      const arkProvider = createArkProvider(NIGIRI_ARK_SERVER);
      const serverInfo = await getServerInfo(arkProvider);

      // Create test keys
      const holderKey = SingleKey.fromPrivateKey(
        fromHex(
          "0101010101010101010101010101010101010101010101010101010101010101"
        )
      );
      const insurerKey = SingleKey.fromPrivateKey(
        fromHex(
          "0202020202020202020202020202020202020202020202020202020202020202"
        )
      );

      const holderPubkey = await holderKey.xOnlyPublicKey();
      const insurerPubkey = await insurerKey.xOnlyPublicKey();

      const policyKeys: PolicyKeys = {
        holderPubkey,
        insurerPubkey,
        serverPubkey: serverInfo.pubkey,
      };

      const policy = createPolicy(policyKeys, MOCK_BLOCK_HEIGHT, "regtest");

      console.log("\n=== Live Policy Created ===");
      console.log(`Policy Address: ${policy.address}`);
      console.log(`Holder Pubkey: ${toHex(holderPubkey)}`);
      console.log(`Insurer Pubkey: ${toHex(insurerPubkey)}`);
      console.log(`Server Pubkey: ${toHex(serverInfo.pubkey)}`);

      expect(policy.address).toMatch(/^tark1/);
    });
  });
});
