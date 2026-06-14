export type ErrorKind = "funding" | "rejected" | "generic";

export function classifyError(err: unknown): { message: string; kind: ErrorKind } {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (
    lower.includes("rejected") ||
    lower.includes("denied") ||
    lower.includes("user cancelled") ||
    lower.includes("user rejected")
  ) {
    return { message: "Transaction rejected in wallet.", kind: "rejected" };
  }
  if (
    lower.includes("insufficient") ||
    lower.includes("out of gas") ||
    lower.includes("balance") ||
    lower.includes("einsufficient")
  ) {
    return {
      message:
        "Insufficient funds — your wallet needs testnet APT (for gas) and ShelbyUSD tokens. " +
        "Get APT from the Aptos testnet faucet and ShelbyUSD from the Shelby faucet.",
      kind: "funding",
    };
  }
  return { message: msg, kind: "generic" };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const VIDEO_EXTENSIONS = [".mp4", ".webm", ".mov", ".mkv", ".avi"];

export function isVideo(name: string): boolean {
  const lower = name.toLowerCase();
  return VIDEO_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function shorten(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}
