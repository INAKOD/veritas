export interface ElaResidualAnalysis {
  blockGridRows: number;
  blockGridCols: number;
  meanResidual: number;
  stdResidual: number;
  maxZScore: number;
  suspiciousBlockCount: number;
  suspiciousBlockRatio: number;
  tamperScore: number; // 0..100 (higher = more likely tampered)
  heatmap: number[][]; // normalized 0..1 per block for visual overlay
  interpretation: string;
}

/**
 * Computes a 2D SRM-inspired high-pass residual map (Laplacian 3x3 kernel)
 * and evaluates block-level noise inconsistency (Error Level / Residual Analysis).
 *
 * Authentic photos/scans exhibit relatively consistent sensor noise across blocks;
 * spliced, copy-pasted, or AI-inpainted regions break local noise uniformity.
 */
export function analyzeElaResidual(
  matrix: number[][],
  blockSize = 4
): ElaResidualAnalysis {
  if (matrix.length < 4 || (matrix[0]?.length ?? 0) < 4) {
    throw new Error("Matrix must be at least 4x4 for ELA residual analysis.");
  }

  const h = matrix.length;
  const w = matrix[0].length;
  const residual: number[][] = Array.from({ length: h }, () =>
    Array(w).fill(0)
  );

  // 3x3 Laplacian high-pass filter: center*4 - (top + bottom + left + right)
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const center = matrix[y][x];
      const lap =
        4 * center -
        matrix[y - 1][x] -
        matrix[y + 1][x] -
        matrix[y][x - 1] -
        matrix[y][x + 1];
      residual[y][x] = Math.abs(lap);
    }
  }

  const bSize = Math.max(2, Math.min(blockSize, Math.floor(Math.min(h, w) / 2)));
  const rows = Math.max(1, Math.floor(h / bSize));
  const cols = Math.max(1, Math.floor(w / bSize));

  const blockMeans: number[][] = [];
  const flatMeans: number[] = [];

  for (let br = 0; br < rows; br++) {
    const rowVals: number[] = [];
    for (let bc = 0; bc < cols; bc++) {
      let s = 0;
      let n = 0;
      for (let dy = 0; dy < bSize; dy++) {
        for (let dx = 0; dx < bSize; dx++) {
          const y = br * bSize + dy;
          const x = bc * bSize + dx;
          if (y > 0 && y < h - 1 && x > 0 && x < w - 1) {
            s += residual[y][x];
            n++;
          }
        }
      }
      const avg = n > 0 ? s / n : 0;
      rowVals.push(avg);
      flatMeans.push(avg);
    }
    blockMeans.push(rowVals);
  }

  const meanResidual =
    flatMeans.reduce((acc, v) => acc + v, 0) / Math.max(1, flatMeans.length);
  const variance =
    flatMeans.reduce((acc, v) => acc + (v - meanResidual) ** 2, 0) /
    Math.max(1, flatMeans.length);
  const stdResidual = Math.sqrt(variance);

  let maxZScore = 0;
  let suspiciousBlockCount = 0;
  const maxBlockVal = Math.max(...flatMeans, 1e-6);

  const heatmap: number[][] = blockMeans.map((row) =>
    row.map((val) => {
      const z = stdResidual > 1e-6 ? Math.abs(val - meanResidual) / stdResidual : 0;
      if (z > maxZScore) maxZScore = z;
      if (z > 2.2 && val > 2.0) suspiciousBlockCount++;
      return Number((val / maxBlockVal).toFixed(3));
    })
  );

  const totalBlocks = rows * cols;
  const suspiciousBlockRatio = suspiciousBlockCount / Math.max(1, totalBlocks);

  // Tamper score combines localized outlier Z-score and suspicious region ratio
  let rawScore = 0;
  if (maxZScore > 2.0 && meanResidual + stdResidual > 1.0) {
    rawScore += Math.min(60, (maxZScore - 2.0) * 18);
  }
  if (suspiciousBlockCount > 0) {
    rawScore += Math.min(40, suspiciousBlockRatio * 180 + suspiciousBlockCount * 4);
  }
  const tamperScore = Math.round(Math.min(100, Math.max(0, rawScore)));

  let interpretation =
    "Niveau de bruit résiduel homogène : aucune zone retouchée manifeste.";
  if (tamperScore >= 55) {
    interpretation =
      "Forte hétérogénéité locale du bruit (ELA/SRM) : suspicion de retouche, collage ou inpainting IA sur les zones rouges de la heatmap.";
  } else if (tamperScore >= 25) {
    interpretation =
      "Variations locales modérées détectées : vérifier les zones lumineuses sur la heatmap.";
  }

  return {
    blockGridRows: rows,
    blockGridCols: cols,
    meanResidual: Number(meanResidual.toFixed(3)),
    stdResidual: Number(stdResidual.toFixed(3)),
    maxZScore: Number(maxZScore.toFixed(2)),
    suspiciousBlockCount,
    suspiciousBlockRatio: Number(suspiciousBlockRatio.toFixed(4)),
    tamperScore,
    heatmap,
    interpretation,
  };
}
