/** Finds a tag ID (e.g. GTB0001) in typed text, a URL or a scanned QR code. Null if there isn't one. */
export function findTagId(text: string): string | null {
  return /\b(GTB|GTK|GTT|GTU)[0-9]{4,8}\b/.exec(text.toUpperCase())?.[0] ?? null;
}
