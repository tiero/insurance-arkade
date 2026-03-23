/**
 * CLTV delay for holder recovery and onchain coop paths.
 * Approximately 1 day in seconds (24 hours).
 */
export const EXIT_DELAY_SECONDS = 86400n; // 24 * 60 * 60

/**
 * CLTV delay for insurer final claim path.
 * Approximately 1 year in seconds.
 */
export const INSURER_FINAL_SECONDS = 31536000n; // 365 * 24 * 60 * 60

/**
 * Default Arkade server configuration.
 */
export const DEFAULT_CONFIG = {
  serverUrl: "https://arkade.computer",
  network: "bitcoin" as const,
} as const;

/**
 * Key storage directory (relative to home).
 */
export const KEY_STORAGE_DIR = ".insurance-arkade";
