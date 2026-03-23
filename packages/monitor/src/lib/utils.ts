import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatSats(sats: bigint): string {
  return new Intl.NumberFormat().format(sats) + " sats";
}

export function formatAddress(address: string, chars: number = 8): string {
  if (address.length <= chars * 2 + 3) return address;
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

export function formatTxid(txid: string, chars: number = 8): string {
  if (txid.length <= chars * 2 + 3) return txid;
  return `${txid.slice(0, chars)}...${txid.slice(-chars)}`;
}

export function estimateBlockTime(blocks: number): string {
  const minutes = blocks * 10;
  if (minutes < 60) return `~${minutes} min`;
  if (minutes < 1440) return `~${Math.round(minutes / 60)} hours`;
  return `~${Math.round(minutes / 1440)} days`;
}
