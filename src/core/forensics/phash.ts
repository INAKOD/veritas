/**
 * Downsamples a 2D grayscale matrix to target dimensions using area averaging.
 */
function resizeMatrix(
  matrix: number[][],
  targetH: number,
  targetW: number
): number[][] {
  const srcH = matrix.length;
  const srcW = matrix[0]?.length ?? 0;
  if (srcH === 0 || srcW === 0) {
    throw new Error("Cannot compute perceptual hash of an empty matrix.");
  }

  const out: number[][] = [];
  for (let y = 0; y < targetH; y++) {
    const row: number[] = [];
    const y0 = Math.floor((y * srcH) / targetH);
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * srcH) / targetH));
    for (let x = 0; x < targetW; x++) {
      const x0 = Math.floor((x * srcW) / targetW);
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * srcW) / targetW));
      let sum = 0;
      let count = 0;
      for (let sy = y0; sy < y1 && sy < srcH; sy++) {
        for (let sx = x0; sx < x1 && sx < srcW; sx++) {
          sum += matrix[sy][sx];
          count++;
        }
      }
      row.push(count > 0 ? sum / count : 0);
    }
    out.push(row);
  }
  return out;
}

/**
 * Computes a 64-bit Difference Hash (dHash) returned as a 16-char hex string.
 * Resilient to slight scaling, brightness shifts, and compression.
 */
export function computeDHash(matrix: number[][]): string {
  const small = resizeMatrix(matrix, 8, 9);
  let bits = "";
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      bits += small[y][x] < small[y][x + 1] ? "1" : "0";
    }
  }
  let hex = "";
  for (let i = 0; i < 64; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  }
  return hex;
}

/**
 * Computes Hamming distance (number of differing bits) between two equal-length hex hashes.
 */
export function hammingDistanceHex(hashA: string, hashB: string): number {
  const a = hashA.trim().toLowerCase();
  const b = hashB.trim().toLowerCase();
  if (a.length !== b.length) {
    throw new Error("Perceptual hashes must have equal length.");
  }
  let dist = 0;
  for (let i = 0; i < a.length; i++) {
    let xor = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (xor > 0) {
      dist += xor & 1;
      xor >>= 1;
    }
  }
  return dist;
}

export function perceptualSimilarity(hashA: string, hashB: string): {
  hammingDistance: number;
  similarityPercent: number;
  verdict: "IDENTICAL_OR_NEAR_DUPLICATE" | "MODIFIED_VARIANT" | "DIFFERENT";
} {
  const dist = hammingDistanceHex(hashA, hashB);
  const totalBits = hashA.length * 4;
  const similarityPercent = Number(
    (((totalBits - dist) / totalBits) * 100).toFixed(2)
  );

  let verdict: "IDENTICAL_OR_NEAR_DUPLICATE" | "MODIFIED_VARIANT" | "DIFFERENT" =
    "DIFFERENT";
  if (dist <= 5) verdict = "IDENTICAL_OR_NEAR_DUPLICATE";
  else if (dist <= 16) verdict = "MODIFIED_VARIANT";

  return { hammingDistance: dist, similarityPercent, verdict };
}
