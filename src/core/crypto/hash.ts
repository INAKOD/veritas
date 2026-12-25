import crypto from "node:crypto";

/**
 * Computes a lowercase hex SHA-256 digest of a UTF-8 string or Buffer.
 */
export function sha256(input: string | Buffer | Uint8Array): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

/**
 * Recursively sorts object keys to produce deterministic canonical JSON.
 * Ensures cryptographic signatures never fail due to key ordering differences.
 */
export function canonicalizeValue(value: unknown): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(canonicalizeValue);
  }
  const record = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(record).sort()) {
    if (record[key] !== undefined) {
      sorted[key] = canonicalizeValue(record[key]);
    }
  }
  return sorted;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalizeValue(value));
}

export function sha256Canonical(value: unknown): string {
  return sha256(canonicalJson(value));
}
