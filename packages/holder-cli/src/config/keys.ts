import { SingleKey } from "@arkade-os/sdk";
import { hex } from "@scure/base";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";
import { KEY_STORAGE_DIR } from "@insurance-arkade/core";

const KEY_FILE_NAME = "holder-key.json";

interface KeyFile {
  privateKey: string;
  publicKey: string;
  createdAt: string;
}

/**
 * Gets the key storage directory path.
 */
function getKeyDir(): string {
  return path.join(os.homedir(), KEY_STORAGE_DIR);
}

/**
 * Gets the holder key file path.
 */
function getKeyFilePath(): string {
  return path.join(getKeyDir(), KEY_FILE_NAME);
}

/**
 * Ensures the key storage directory exists.
 */
function ensureKeyDir(): void {
  const dir = getKeyDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
}

/**
 * Generates a new random holder key and saves it.
 */
export async function generateHolderKey(): Promise<SingleKey> {
  const identity = SingleKey.fromRandomBytes();
  await saveHolderKey(identity);
  return identity;
}

/**
 * Saves the holder key to the key file.
 */
export async function saveHolderKey(identity: SingleKey): Promise<string> {
  ensureKeyDir();

  // Use the SDK's toHex() method to export the private key
  const privateKey = identity.toHex();
  const publicKey = hex.encode(await identity.xOnlyPublicKey());

  const keyData: KeyFile = {
    privateKey,
    publicKey,
    createdAt: new Date().toISOString(),
  };

  const filePath = getKeyFilePath();
  fs.writeFileSync(filePath, JSON.stringify(keyData, null, 2), {
    mode: 0o600,
  });

  return filePath;
}

/**
 * Loads the holder key from the key file.
 */
export function loadHolderKey(): SingleKey | null {
  const filePath = getKeyFilePath();

  if (!fs.existsSync(filePath)) {
    return null;
  }

  const content = fs.readFileSync(filePath, "utf-8");
  const keyData: KeyFile = JSON.parse(content);

  return SingleKey.fromPrivateKey(hex.decode(keyData.privateKey));
}

/**
 * Loads the holder key from a specific file path.
 */
export function loadHolderKeyFromFile(filePath: string): SingleKey {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Key file not found: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, "utf-8");
  const keyData: KeyFile = JSON.parse(content);

  return SingleKey.fromPrivateKey(hex.decode(keyData.privateKey));
}

/**
 * Gets or creates the holder key.
 * If a key file path is provided, loads from that file.
 * Otherwise, loads from default location or generates new.
 */
export async function getOrCreateHolderKey(
  keyFilePath?: string
): Promise<{ identity: SingleKey; isNew: boolean; filePath: string }> {
  // If specific file provided, load from it
  if (keyFilePath) {
    const identity = loadHolderKeyFromFile(keyFilePath);
    return { identity, isNew: false, filePath: keyFilePath };
  }

  // Try to load existing key
  const existing = loadHolderKey();
  if (existing) {
    return { identity: existing, isNew: false, filePath: getKeyFilePath() };
  }

  // Generate new key
  const identity = await generateHolderKey();
  return { identity, isNew: true, filePath: getKeyFilePath() };
}

/**
 * Exports the key file path for backup.
 */
export function getKeyFilePathForExport(): string | null {
  const filePath = getKeyFilePath();
  return fs.existsSync(filePath) ? filePath : null;
}
