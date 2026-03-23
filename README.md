# Insurance Arkade

Bitcoin-backed insurance collateral protocol using Arkade's VTXO system.

## Overview

This protocol enables trustless collateral management between insurance companies and policy holders using Bitcoin. It leverages Arkade's virtual transaction output (VTXO) system for instant, cheap offchain transactions with onchain fallback guarantees.

### Key Features

- **5 spending paths** via custom tapscript for different scenarios
- **No trusted custody** - cryptographic guarantees for fund recovery
- **Instant settlements** - offchain transactions via Arkade server
- **Onchain fallbacks** - timelocked paths if server goes offline

## Architecture

```
packages/
├── core/           # Tapscript builders, types, address derivation
├── insurer-cli/    # CLI for insurance company operations
├── holder-cli/     # CLI for policy holder operations
└── monitor/        # React app for real-time VTXO monitoring
```

## Tapscript Structure

| Leaf | Name | Signers | Timelock | Use Case |
|------|------|---------|----------|----------|
| 0 | Forfeit | Holder + Insurer + Server | None | Cooperative close |
| 1 | Insurer Claim | Insurer + Server | None | Valid insurance claim |
| 2 | Holder Recovery | Holder + Server | CLTV +144 blocks | Insurer unresponsive |
| 3 | Onchain Coop | Holder + Insurer | CLTV +144 blocks | Server offline coop |
| 4 | Insurer Final | Insurer only | CLTV +52704 blocks | ~1 year fallback |

> **Note:** Timelocked leaves use CLTV (absolute block height) instead of CSV (relative timelock) because Ark VTXOs don't support CSV in exit closures.

## Quick Start

### Prerequisites

- Node.js 18+
- pnpm 8+

### Installation

```bash
# Clone and install
cd insurance-arkade
pnpm install

# Build all packages
pnpm build
```

### Running the Monitor

```bash
cd packages/monitor
pnpm dev
```

Open http://localhost:1234 to view the dashboard.

### Using the CLIs

#### Insurer CLI

```bash
# Show your public key (share with holders)
node packages/insurer-cli/bin/insurer.js show-pubkey

# Generate a policy address
node packages/insurer-cli/bin/insurer.js create-policy --holder-pubkey <32-byte-hex>

# Claim collateral (Leaf 1)
node packages/insurer-cli/bin/insurer.js claim --vtxo-id <txid:vout> --holder-pubkey <hex> --to <address>

# View key info
node packages/insurer-cli/bin/insurer.js list-policies
```

#### Holder CLI

```bash
# Show your public key (share with insurer)
node packages/holder-cli/bin/holder.js show-pubkey

# Get deposit instructions
node packages/holder-cli/bin/holder.js deposit --insurer-pubkey <hex> --amount <sats>

# Check policy status
node packages/holder-cli/bin/holder.js status --insurer-pubkey <hex>

# Recover funds (Leaf 2, after 144 blocks)
node packages/holder-cli/bin/holder.js recover --vtxo-id <txid:vout> --insurer-pubkey <hex> --to <address>
```

## Demo Walkthrough

### 1. Setup

```bash
# Build all packages
pnpm install && pnpm build

# Optional: Start the monitor in a separate terminal
cd packages/monitor && pnpm dev
```

### 2. Exchange Public Keys

**Step 1: Insurer shares their pubkey:**
```bash
node packages/insurer-cli/bin/insurer.js show-pubkey
# Output: fad9a8cdac7f19be3b82464687ef27c0f5e4e3941ee7695b26a8f0f4ba8532bc
# Share this with the holder
```

**Step 2: Holder shares their pubkey:**
```bash
node packages/holder-cli/bin/holder.js show-pubkey
# Output: 460d2a02d028f8e8cf6ca504ca94081905e01db2d147797bc42ee444493285d1
# Share this with the insurer
```

### 3. Create Policy

**Insurer creates the policy address:**
```bash
node packages/insurer-cli/bin/insurer.js create-policy --holder-pubkey <holder-pubkey>
# Output: Policy Address: bc1p...
# Share this address with the holder
```

### 4. Deposit Funds

**Holder deposits to policy address:**
1. Send BTC to the policy address via Arkade boarding
2. Check status: `node packages/holder-cli/bin/holder.js status --insurer-pubkey <insurer-pubkey>`
3. VTXO should appear in the monitor dashboard

### 5. Claim or Close

**Cooperative close (both parties agree):**
```bash
# Holder initiates
node packages/holder-cli/bin/holder.js request-close --vtxo-id <txid:vout> --insurer-pubkey <hex>
# Send the PSBT to insurer

# Insurer completes
node packages/insurer-cli/bin/insurer.js close --vtxo-id <txid:vout> --holder-pubkey <hex>
```

**Insurer claim (valid claim):**
```bash
node packages/insurer-cli/bin/insurer.js claim --vtxo-id <txid:vout> --holder-pubkey <hex> --to <address>
```

**Holder recovery (insurer unresponsive):**
```bash
# Wait 144 blocks (~24 hours)
node packages/holder-cli/bin/holder.js recover --vtxo-id <txid:vout> --insurer-pubkey <hex> --to <address>
```

## Key Management

Keys are automatically generated on first use and stored in `~/.insurance-arkade/`:
- `insurer-key.json` - Insurer's private key
- `holder-key.json` - Holder's private key

**Important:** Back up these files! You need them to claim/recover funds.

To use a specific key file:
```bash
./bin/insurer.js create-policy --key-file /path/to/backup.json --holder-pubkey <hex>
```

## Configuration

Default server: `https://arkade.computer`

Override with `--server` flag:
```bash
./bin/insurer.js create-policy --server https://custom-server.com --holder-pubkey <hex>
```

## Development

```bash
# Build all packages
pnpm build

# Run in dev mode (watch)
pnpm dev

# Run tests
pnpm test
```

### Running E2E Tests with Nigiri

To run the full end-to-end tests with a local regtest environment:

1. **Install Nigiri** (if not already installed):

   ```bash
   curl https://getnigiri.vulpem.com | bash
   ```

2. **Start Nigiri with Ark**:

   ```bash
   nigiri start --ark
   ```

   This starts:
   - Bitcoin Core (regtest)
   - Electrs (block explorer)
   - Esplora API at `http://localhost:3000`
   - Ark server at `http://localhost:7070`

3. **Run the E2E tests**:

   ```bash
   NIGIRI_RUNNING=true pnpm test
   ```

4. **Stop Nigiri when done**:

   ```bash
   nigiri stop
   ```

> **Tip:** The tests use `MOCK_BLOCK_HEIGHT = 100000n` for deterministic testing. In production, the current block height is fetched from the blockchain for CLTV timelock calculations.

## Technical Details

### Dependencies

- `@arkade-os/sdk` - Arkade wallet and transaction building
- `@scure/base` - Hex/Base64 encoding (NOT bitcoinjs-lib)
- `@scure/btc-signer` - Bitcoin transaction signing

### Constants

- `EXIT_DELAY = 144` blocks (~1 day)
- `INSURER_FINAL = 52704` blocks (~1 year)

### Address Derivation

Policy addresses are deterministic from three public keys:
```typescript
import { createPolicy } from "@insurance-arkade/core";

const policy = createPolicy({
  holderPubkey,   // 32 bytes x-only
  insurerPubkey,  // 32 bytes x-only
  serverPubkey,   // from arkProvider.getInfo()
});

console.log(policy.address); // bc1p...
```

## License

MIT
