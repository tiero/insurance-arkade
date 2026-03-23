# Insurance Collateral Protocol: Coding Agent Prompt

## Mission

Build a prototype web application demonstrating Bitcoin-backed insurance collateral using Arkade's VTXO system. Two actors: Insurance Company and Policy Holder. Custom tapscript with five spending paths.

---

## Dialectical Framework

### Thesis: The Problem

Insurance companies require collateral. Traditional Bitcoin collateral has three failure modes:

1. **Custody risk**: Insurer holds keys, holder has no guarantee of return
2. **Liveness risk**: Multisig requires both parties online forever
3. **Opacity**: Neither party can audit collateral state without on-chain settlement

The holder needs a cryptographic guarantee: "If you stop cooperating, I get my bitcoin back after a fixed period."

### Antithesis: Why This Is Hard

Bitcoin script is limited. You cannot encode "holder gets funds back after 1 year unless insurer has a valid claim" without:

- Oracles (trusted third parties)
- Complex covenant logic (not available on mainnet)
- Always-online infrastructure

Additionally, on-chain transactions are expensive. Every policy creation, claim, or release costs fees and takes time.

### Synthesis: Arkade VTXOs

Arkade solves this by separating **offchain execution** from **onchain settlement**:

- **Offchain**: Server co-signs transactions instantly. Cheap, fast, auditable.
- **Onchain**: Timelocked fallback paths. No server needed. Bitcoin-final.

The server is NOT trusted with funds. It only provides liveness. If server disappears, the VTXO unrolls to Bitcoin and the timelocked scripts activate.

---

## Reference Implementation: Spilman Channel Example

Study this example from `@arkade-os/sdk` to understand the pattern for custom tapscripts:

```javascript
import {
    SingleKey,
    Wallet,
    RestArkProvider,
    RestIndexerProvider,
    buildOffchainTx,
    VtxoScript,
    MultisigTapscript,
    CLTVMultisigTapscript,
    CSVMultisigTapscript,
    networks,
} from "@arkade-os/sdk";
import { base64, hex } from "@scure/base";
import { Transaction } from "@scure/btc-signer/transaction.js";

const SERVER_PUBLIC_KEY = hex.decode(
    "e35799157be4b37565bb5afe4d04e6a0fa0a4b6a4f4e48b0d904685d253cdbdb"
);

const alice = SingleKey.fromRandomBytes();
const bob = SingleKey.fromRandomBytes();

// Build tapscript leaves using SDK helpers:

// Leaf 0: Multisig (Alice + Bob + Server) - no timelock
const updateScript = MultisigTapscript.encode({
    pubkeys: [
        await alice.xOnlyPublicKey(),
        await bob.xOnlyPublicKey(),
        SERVER_PUBLIC_KEY,
    ],
}).script;

// Leaf 1: CLTV + Multisig (Alice + Server after absolute block height)
const refundScript = CLTVMultisigTapscript.encode({
    pubkeys: [await alice.xOnlyPublicKey(), SERVER_PUBLIC_KEY],
    absoluteTimelock: BigInt(chainTip + 10),
}).script;

// Leaf 2: CSV + Multisig (Alice + Bob after relative blocks)
const unilateralUpdateScript = CSVMultisigTapscript.encode({
    pubkeys: [await alice.xOnlyPublicKey(), await bob.xOnlyPublicKey()],
    timelock: { type: "blocks", value: 100n },
}).script;

// Leaf 3: CSV + Single sig (Alice only after relative blocks)
const unilateralRefundScript = CSVMultisigTapscript.encode({
    pubkeys: [await alice.xOnlyPublicKey()],
    timelock: { type: "blocks", value: 102n },
}).script;

// Assemble into VtxoScript (handles taproot tree construction)
const virtualSpilmanChannel = new VtxoScript([
    updateScript,
    refundScript,
    unilateralUpdateScript,
    unilateralRefundScript,
]);

// Derive address from VtxoScript
const address = virtualSpilmanChannel
    .address(networks.regtest.hrp, SERVER_PUBLIC_KEY)
    .encode();

// Query VTXOs at custom script address
const indexerProvider = new RestIndexerProvider("http://localhost:7070");
const spendableVtxos = await indexerProvider.getVtxos({
    scripts: [hex.encode(virtualSpilmanChannel.pkScript)],
    spendableOnly: true,
});

// Build input with tapLeafScript and tapTree
const vtxo = spendableVtxos.vtxos[0];
const input = {
    ...vtxo,
    tapLeafScript: virtualSpilmanChannel.findLeaf(hex.encode(updateScript)),
    tapTree: virtualSpilmanChannel.encode(),
};

// Build offchain transaction
const { arkTx, checkpoints } = buildOffchainTx(
    [input],
    [
        { amount: BigInt(1000), script: virtualSpilmanChannel.pkScript },
        { amount: BigInt(9000), script: virtualSpilmanChannel.pkScript },
    ],
    serverUnrollScript
);

// Sign and submit
const signedTx = await alice.sign(arkTx);
const { arkTxid, signedCheckpointTxs } = await arkProvider.submitTx(
    base64.encode(signedTx.toPSBT()),
    checkpoints.map((c) => base64.encode(c.toPSBT()))
);
```

Key patterns from this example:
1. Use `@scure/base` for hex/base64, NOT bitcoinjs-lib
2. Use `@scure/btc-signer` for Transaction, NOT bitcoinjs-lib
3. SDK provides `MultisigTapscript`, `CLTVMultisigTapscript`, `CSVMultisigTapscript` helpers
4. `VtxoScript` assembles leaves and handles address derivation
5. Input needs `tapLeafScript` (from `findLeaf()`) and `tapTree` (from `encode()`)
6. `buildOffchainTx()` constructs the virtual transaction
7. Submit via `arkProvider.submitTx()` then `arkProvider.finalizeTx()`

---

## Technical Specification

### Tapscript Structure

```
Internal key: Server pubkey (for Arkade batch participation)

Tapscript leaves:
├─ Leaf 0 (forfeit):         <holder> CHECKSIGVERIFY <insurer> CHECKSIGVERIFY <server> CHECKSIG
├─ Leaf 1 (insurer+server):  <insurer> CHECKSIGVERIFY <server> CHECKSIG
├─ Leaf 2 (holder+server):   <144> CSV DROP <holder> CHECKSIGVERIFY <server> CHECKSIG
├─ Leaf 3 (onchain coop):    <144> CSV DROP <holder> CHECKSIGVERIFY <insurer> CHECKSIG
└─ Leaf 4 (insurer final):   <52704> CSV DROP <insurer> CHECKSIG
```

### Leaf Semantics

| Leaf | Name | Who Signs | When | Use Case |
|------|------|-----------|------|----------|
| 0 | Forfeit | Holder + Insurer + Server | Anytime offchain | Cooperative close, policy updates |
| 1 | Insurer Claim | Insurer + Server | Anytime offchain | Insurer claims collateral (valid claim) |
| 2 | Holder Recovery | Holder + Server | After 144 blocks offchain | Holder recovers if insurer ghosts |
| 3 | Onchain Coop | Holder + Insurer | After 144 blocks onchain | Cooperative close after unilateral exit |
| 4 | Insurer Final | Insurer only | After 52704 blocks onchain | Insurer's final claim (~1 year) |

### Constants

```typescript
const EXIT_DELAY = 144;        // ~1 day in blocks
const INSURER_FINAL = 52704;   // ~1 year in blocks (EXIT_DELAY + 52560)
```

### Address Derivation

The policy address is deterministic from three public keys:
- `holderPubkey`: Policy holder's compressed public key
- `insurerPubkey`: Insurance company's compressed public key  
- `serverPubkey`: Arkade server's public key (from `arkProvider.getInfo()`)

No block height needed. No state. Same inputs = same address.

---

## Architecture

### Packages

```
packages/
├── core/           # Tapscript builders, types, address derivation
├── insurer-cli/    # CLI for insurance company operations
├── holder-cli/     # CLI for policy holder operations
└── monitor/        # React app for real-time VTXO monitoring
```

### Core Package (`packages/core`)

```typescript
// types.ts
import { SingleKey } from "@arkade-os/sdk";

interface PolicyKeys {
  holderPubkey: Uint8Array;  // x-only pubkey from identity.xOnlyPublicKey()
  insurerPubkey: Uint8Array;
  serverPubkey: Uint8Array;
}

interface Policy {
  keys: PolicyKeys;
  address: string;
  vtxoScript: VtxoScript;
  scripts: {
    forfeit: Uint8Array;
    insurerClaim: Uint8Array;
    holderRecovery: Uint8Array;
    onchainCoop: Uint8Array;
    insurerFinal: Uint8Array;
  };
}

// constants.ts
export const EXIT_DELAY = 144n;        // ~1 day in blocks
export const INSURER_FINAL = 52704n;   // ~1 year in blocks

// policy.ts
import { VtxoScript, MultisigTapscript, CSVMultisigTapscript, networks } from "@arkade-os/sdk";

function createPolicy(keys: PolicyKeys, network: "bitcoin" | "regtest" = "bitcoin"): Policy;
function getPolicyAddress(keys: PolicyKeys, network?: string): string;
function buildPolicyScripts(keys: PolicyKeys): Policy["scripts"];
```

### Insurer CLI (`packages/insurer-cli`)

Commands:
- `create-policy --holder-pubkey <hex>`: Generate policy address
- `claim --vtxo-id <id>`: Claim collateral via Leaf 1
- `close --vtxo-id <id>`: Cooperative close via Leaf 0 (needs holder sig)
- `list-policies`: Show all active policies

### Holder CLI (`packages/holder-cli`)

Commands:
- `deposit --policy-address <addr> --amount <sats>`: Fund policy via boarding
- `request-close --vtxo-id <id>`: Request cooperative close
- `recover --vtxo-id <id>`: Unilateral recovery via Leaf 2 (if insurer ghosts)
- `status --policy-address <addr>`: Check policy state

### Monitor (`packages/monitor`)

React app showing:
- Active policies (VTXOs at policy addresses)
- VTXO state changes in real-time (SSE from Arkade indexer)
- Which leaf was used for each spend
- Countdown timers for timelocked paths

---

## Implementation Guidance

### Step 1: Script Building with SDK Helpers

Use the SDK's built-in tapscript encoders:

```typescript
import {
    SingleKey,
    VtxoScript,
    MultisigTapscript,
    CSVMultisigTapscript,
    networks,
} from "@arkade-os/sdk";
import { hex } from "@scure/base";

// Get pubkeys
const holderPubkey = await holderIdentity.xOnlyPublicKey();
const insurerPubkey = await insurerIdentity.xOnlyPublicKey();
const serverPubkey = hex.decode(serverPubkeyHex);

// Leaf 0 (forfeit): holder + insurer + server, no timelock
const forfeitScript = MultisigTapscript.encode({
    pubkeys: [holderPubkey, insurerPubkey, serverPubkey],
}).script;

// Leaf 1 (insurer+server): insurer + server, no timelock
const insurerClaimScript = MultisigTapscript.encode({
    pubkeys: [insurerPubkey, serverPubkey],
}).script;

// Leaf 2 (holder+server): holder + server after 144 blocks
const holderRecoveryScript = CSVMultisigTapscript.encode({
    pubkeys: [holderPubkey, serverPubkey],
    timelock: { type: "blocks", value: BigInt(EXIT_DELAY) },
}).script;

// Leaf 3 (onchain coop): holder + insurer after 144 blocks (no server)
const onchainCoopScript = CSVMultisigTapscript.encode({
    pubkeys: [holderPubkey, insurerPubkey],
    timelock: { type: "blocks", value: BigInt(EXIT_DELAY) },
}).script;

// Leaf 4 (insurer final): insurer only after ~1 year
const insurerFinalScript = CSVMultisigTapscript.encode({
    pubkeys: [insurerPubkey],
    timelock: { type: "blocks", value: BigInt(INSURER_FINAL) },
}).script;
```

### Step 2: Assemble VtxoScript and Derive Address

```typescript
// Create VtxoScript from leaves
const policyScript = new VtxoScript([
    forfeitScript,
    insurerClaimScript,
    holderRecoveryScript,
    onchainCoopScript,
    insurerFinalScript,
]);

// Derive policy address
const policyAddress = policyScript
    .address(networks.bitcoin.hrp, serverPubkey)  // or networks.regtest.hrp for testnet
    .encode();

console.log("Policy Address:", policyAddress);
```

### Step 3: Query VTXOs at Policy Address

```typescript
import { RestIndexerProvider } from "@arkade-os/sdk";

const indexerProvider = new RestIndexerProvider("https://arkade.computer");

// Get spendable VTXOs for the policy script
const result = await indexerProvider.getVtxos({
    scripts: [hex.encode(policyScript.pkScript)],
    spendableOnly: true,
});

const policyVtxos = result.vtxos;
```

### Step 4: Spend via Specific Leaf

```typescript
import { buildOffchainTx, RestArkProvider } from "@arkade-os/sdk";
import { base64 } from "@scure/base";

const arkProvider = new RestArkProvider("https://arkade.computer");
const infos = await arkProvider.getInfo();
const serverUnrollScript = CSVMultisigTapscript.decode(
    hex.decode(infos.checkpointTapscript)
);

// Build input targeting specific leaf (e.g., insurerClaimScript for Leaf 1)
const vtxo = policyVtxos[0];
const input = {
    ...vtxo,
    tapLeafScript: policyScript.findLeaf(hex.encode(insurerClaimScript)),
    tapTree: policyScript.encode(),
};

// Build offchain transaction
const { arkTx, checkpoints } = buildOffchainTx(
    [input],
    [{ amount: BigInt(vtxo.value), script: insurerWallet.pkScript }],
    serverUnrollScript
);

// Sign (insurer signs first, then we need server co-sign via submit)
const signedTx = await insurerIdentity.sign(arkTx);

// Submit to server
const { arkTxid, signedCheckpointTxs } = await arkProvider.submitTx(
    base64.encode(signedTx.toPSBT()),
    checkpoints.map((c) => base64.encode(c.toPSBT()))
);

// Finalize with checkpoint signatures
const finalCheckpoints = await Promise.all(
    signedCheckpointTxs.map(async (c) => {
        const tx = Transaction.fromPSBT(base64.decode(c), { allowUnknown: true });
        const signed = await insurerIdentity.sign(tx, [0]);
        return base64.encode(signed.toPSBT());
    })
);

await arkProvider.finalizeTx(arkTxid, finalCheckpoints);
```

---

## Arkade Server Configuration

```typescript
const ARKADE_CONFIG = {
  serverUrl: 'https://arkade.computer',
  // Esplora can be left empty, SDK uses mempool.space by default
};
```

---

## Testing Flow

### Happy Path: Cooperative Close

1. Insurer generates policy address from holder's pubkey
2. Holder deposits bitcoin via boarding address
3. VTXO appears in monitor
4. Policy term completes (or early termination agreed)
5. Both sign via Leaf 0 (forfeit)
6. Holder receives collateral minus fee, insurer receives fee

### Claim Path: Insurer Claims

1. Valid insurance claim occurs
2. Insurer + server sign via Leaf 1
3. Insurer receives full collateral
4. Monitor shows claim transaction

### Recovery Path: Holder Recovers

1. Insurer becomes unresponsive
2. Holder waits 144 blocks
3. Holder + server sign via Leaf 2
4. Holder receives full collateral

### Unilateral Exit: Server Down

1. Server goes offline
2. Holder triggers unilateral exit (VTXO unrolls to Bitcoin)
3. Wait 144 blocks for onchain CSV
4. Holder + Insurer sign via Leaf 3, OR
5. Wait 52704 blocks, Insurer claims via Leaf 4

---

## Constraints

- Use TypeScript throughout
- Use `@arkade-os/sdk` for wallet operations and tapscript helpers
- Use `@scure/base` for hex/base64 encoding (NOT Buffer.toString)
- Use `@scure/btc-signer` for Transaction if needed (NOT bitcoinjs-lib)
- Target `arkade.computer` as the Arkade server
- Monitor should use SSE for real-time updates via `RestIndexerProvider`
- No bitcoinjs-lib dependency

---

## Dependencies

```json
{
  "dependencies": {
    "@arkade-os/sdk": "^0.3.10",
    "@scure/base": "^1.1.0",
    "@scure/btc-signer": "^1.0.0"
  }
}
```

---

## Deliverables

1. Working `packages/core` with policy creation using SDK tapscript helpers
2. `packages/insurer-cli` with create-policy and claim commands
3. `packages/holder-cli` with deposit and status commands
4. `packages/monitor` React app showing live VTXO state
5. README with setup instructions and demo walkthrough

---

## Key Implementation Notes

1. **Pubkeys**: Use `identity.xOnlyPublicKey()` which returns `Uint8Array`, not Buffer
2. **Encoding**: Use `hex.encode()` / `hex.decode()` from `@scure/base`
3. **Timelock format**: CSV uses `{ type: "blocks", value: BigInt(n) }`
4. **Address derivation**: `vtxoScript.address(network.hrp, serverPubkey).encode()`
5. **Leaf selection**: `vtxoScript.findLeaf(hex.encode(scriptBytes))`
6. **Server pubkey**: Get from `arkProvider.getInfo().pubkey`

---

## Success Criteria

The prototype succeeds if:

1. A policy address can be generated from three pubkeys
2. Funds deposited to that address appear as VTXOs
3. Insurer can claim via Leaf 1 with server co-signature
4. Holder can recover via Leaf 2 after CSV delay
5. Monitor displays all operations in real-time
6. All scripts are auditable and match the specification