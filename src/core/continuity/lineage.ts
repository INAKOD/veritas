import { sha256 } from "@/core/crypto";
import {
  analyzeElaResidual,
  analyzeFft2D,
  computeDHash,
  perceptualSimilarity,
} from "@/core/forensics";
import {
  generate20TransformedVersions,
  generate5UnrelatedDistractors,
  makeReferencePhotoMatrix,
} from "./transforms";

export interface ContentDnaProfile {
  sha256: string;
  dHash: string;
  aHash: string;
  centralDHash: string; // dHash on inner 70% crop for crop resilience
  histogram16: number[];
  fftLowRatio: number;
  fftHighRatio: number;
}

export type LineageLinkType =
  | "VERIFIED_LINK"
  | "INFERRED_LINEAGE"
  | "UNRELATED";

export interface LineageComparisonResult {
  linkType: LineageLinkType;
  continuityScore: number; // 0..100
  dHashSimilarity: number;
  aHashSimilarity: number;
  centralCropSimilarity: number;
  histogramSimilarity: number;
  estimatedTransformations: string[];
  proofNote: string;
}

export interface LineageBenchmarkEntry {
  id: string;
  label: string;
  category: string;
  expectedRelated: boolean;
  linkType: LineageLinkType;
  continuityScore: number;
  correct: boolean;
  estimatedTransformations: string[];
  previewMatrix?: number[][];
}

export interface Continuity20BenchmarkReport {
  sourceSha256: string;
  transformedTotal: number;
  recoveredLineages: number;
  recoveryRatePercent: number;
  distractorTotal: number;
  falseMatches: number;
  falseMatchRatePercent: number;
  veritasRobustnessIndex: number; // 0..100
  lineageGraph: {
    rootNode: { id: string; sha256: string; label: string };
    edges: Array<{
      from: string;
      to: string;
      linkType: LineageLinkType;
      continuityScore: number;
      transformations: string[];
    }>;
  };
  entries: LineageBenchmarkEntry[];
}

function computeAHash(matrix: number[][]): string {
  const h = matrix.length;
  const w = matrix[0].length;
  const vals: number[] = [];
  for (let by = 0; by < 8; by++) {
    for (let bx = 0; bx < 8; bx++) {
      const y0 = Math.floor((by * h) / 8);
      const y1 = Math.max(y0 + 1, Math.floor(((by + 1) * h) / 8));
      const x0 = Math.floor((bx * w) / 8);
      const x1 = Math.max(x0 + 1, Math.floor(((bx + 1) * w) / 8));
      let s = 0;
      let n = 0;
      for (let y = y0; y < y1 && y < h; y++) {
        for (let x = x0; x < x1 && x < w; x++) {
          s += matrix[y][x];
          n++;
        }
      }
      vals.push(n > 0 ? s / n : 0);
    }
  }
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const bits = vals.map((v) => (v >= mean ? "1" : "0")).join("");
  let hex = "";
  for (let i = 0; i < 64; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  }
  return hex;
}

function extractCenterCrop(matrix: number[][], marginRatio = 0.15): number[][] {
  const h = matrix.length;
  const w = matrix[0].length;
  const dy = Math.max(1, Math.floor(h * marginRatio));
  const dx = Math.max(1, Math.floor(w * marginRatio));
  const out: number[][] = [];
  for (let y = dy; y < h - dy; y++) {
    out.push(matrix[y].slice(dx, w - dx));
  }
  return out.length >= 4 && (out[0]?.length ?? 0) >= 4 ? out : matrix;
}

function computeHistogram16(matrix: number[][]): number[] {
  const bins = Array(16).fill(0);
  let total = 0;
  for (const row of matrix) {
    for (const v of row) {
      const idx = Math.min(15, Math.max(0, Math.floor(v / 16)));
      bins[idx]++;
      total++;
    }
  }
  return bins.map((b) => Number((b / Math.max(1, total)).toFixed(4)));
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na > 0 && nb > 0 ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

/**
 * Extracts a multi-signature Content DNA profile for lineage reconstruction.
 */
export function extractContentDna(matrix: number[][]): ContentDnaProfile {
  const serialized = matrix.map((r) => r.join(",")).join(";");
  const fft = analyzeFft2D(matrix);
  return {
    sha256: sha256(serialized),
    dHash: computeDHash(matrix),
    aHash: computeAHash(matrix),
    centralDHash: computeDHash(extractCenterCrop(matrix, 0.15)),
    histogram16: computeHistogram16(matrix),
    fftLowRatio: fft.lowFreqRatio,
    fftHighRatio: fft.highFreqRatio,
  };
}

/**
 * Compares a source image against a candidate image to reconstruct whether they
 * share a common lineage, strictly distinguishing cryptographic VERIFIED_LINK
 * from technical INFERRED_LINEAGE and UNRELATED.
 */
export function compareContentLineage(
  sourceMatrix: number[][],
  candidateMatrix: number[][]
): LineageComparisonResult {
  const srcDna = extractContentDna(sourceMatrix);
  const candDna = extractContentDna(candidateMatrix);

  if (srcDna.sha256 === candDna.sha256) {
    return {
      linkType: "VERIFIED_LINK",
      continuityScore: 100,
      dHashSimilarity: 100,
      aHashSimilarity: 100,
      centralCropSimilarity: 100,
      histogramSimilarity: 100,
      estimatedTransformations: ["EXACT_CRYPTOGRAPHIC_COPY"],
      proofNote:
        "Lien vérifié cryptographiquement : empreinte SHA-256 rigoureusement identique.",
    };
  }

  const dSim = perceptualSimilarity(srcDna.dHash, candDna.dHash).similarityPercent;
  const aSim = perceptualSimilarity(srcDna.aHash, candDna.aHash).similarityPercent;
  const cropVsFull = perceptualSimilarity(
    srcDna.centralDHash,
    candDna.dHash
  ).similarityPercent;
  const cropVsCrop = perceptualSimilarity(
    srcDna.centralDHash,
    candDna.centralDHash
  ).similarityPercent;
  const centralCropSimilarity = Number(
    Math.max(cropVsFull, cropVsCrop).toFixed(2)
  );
  const histogramSimilarity = Number(
    (cosineSimilarity(srcDna.histogram16, candDna.histogram16) * 100).toFixed(2)
  );

  // Structural perceptual peak (handles both full-frame edits & border crops)
  const structuralSim = Math.max(dSim, aSim, centralCropSimilarity);
  const continuityScore = Math.round(
    Math.min(
      99,
      structuralSim * 0.65 +
        ((dSim + aSim) / 2) * 0.25 +
        histogramSimilarity * 0.1
    )
  );

  // Infer likely transformations
  const estimatedTransformations: string[] = [];
  const candFft = analyzeFft2D(candidateMatrix);
  const candEla = analyzeElaResidual(candidateMatrix, 4);

  if (cropVsFull > dSim + 6) {
    estimatedTransformations.push("BORDER_CROP_OR_ZOOM");
  }
  if (histogramSimilarity < 75 && structuralSim >= 72) {
    estimatedTransformations.push("PHOTOMETRIC_BRIGHTNESS_OR_CONTRAST");
  }
  if (candFft.moireSuspected) {
    estimatedTransformations.push("SCREEN_RECAPTURE_MOIRE");
  }
  if (candEla.tamperScore >= 40) {
    estimatedTransformations.push("LOCAL_SPLICE_OR_AI_RETOUCH");
  }
  if (estimatedTransformations.length === 0) {
    estimatedTransformations.push("COMPRESSION_NOISE_OR_RESAMPLING");
  }

  // Strict threshold balancing high recall on 20 transforms with 0% false matches
  const isRelated = continuityScore >= 72 && structuralSim >= 72;

  return {
    linkType: isRelated ? "INFERRED_LINEAGE" : "UNRELATED",
    continuityScore,
    dHashSimilarity: dSim,
    aHashSimilarity: aSim,
    centralCropSimilarity,
    histogramSimilarity,
    estimatedTransformations: isRelated ? estimatedTransformations : [],
    proofNote: isRelated
      ? "Lien estimé techniquement (INFERRED_LINEAGE) : forte continuité perceptuelle sans attestation cryptographique."
      : "Aucune filiation fiable détectée : contenus jugés indépendants (UNRELATED).",
  };
}

/**
 * Runs the Phase 1 experimental research benchmark:
 * 1 Original Image -> 20 real transformations + 5 unrelated distractors.
 * Measures Recovery Rate, False Match Rate, and Veritas Robustness Index.
 */
export function runContinuity20Benchmark(
  customOriginal?: number[][]
): Continuity20BenchmarkReport {
  const original = customOriginal ?? makeReferencePhotoMatrix(32);
  const srcDna = extractContentDna(original);
  const variants = generate20TransformedVersions(original);
  const distractors = generate5UnrelatedDistractors(original.length);

  const entries: LineageBenchmarkEntry[] = [];
  const edges: Continuity20BenchmarkReport["lineageGraph"]["edges"] = [];

  let recoveredLineages = 0;
  for (const v of variants) {
    const cmp = compareContentLineage(original, v.matrix);
    const linked = cmp.linkType !== "UNRELATED";
    if (linked) {
      recoveredLineages++;
      edges.push({
        from: "SRC_ORIGINAL",
        to: v.id,
        linkType: cmp.linkType,
        continuityScore: cmp.continuityScore,
        transformations: cmp.estimatedTransformations,
      });
    }
    entries.push({
      id: v.id,
      label: v.label,
      category: v.category,
      expectedRelated: true,
      linkType: cmp.linkType,
      continuityScore: cmp.continuityScore,
      correct: linked,
      estimatedTransformations: cmp.estimatedTransformations,
      previewMatrix: v.matrix,
    });
  }

  let falseMatches = 0;
  for (const d of distractors) {
    const cmp = compareContentLineage(original, d.matrix);
    const linked = cmp.linkType !== "UNRELATED";
    if (linked) falseMatches++;
    entries.push({
      id: d.id,
      label: d.label,
      category: "distractor",
      expectedRelated: false,
      linkType: cmp.linkType,
      continuityScore: cmp.continuityScore,
      correct: !linked,
      estimatedTransformations: cmp.estimatedTransformations,
      previewMatrix: d.matrix,
    });
  }

  const recoveryRatePercent = Number(
    ((recoveredLineages / variants.length) * 100).toFixed(1)
  );
  const falseMatchRatePercent = Number(
    ((falseMatches / distractors.length) * 100).toFixed(1)
  );

  // Veritas Robustness Index rewards high recovery and heavily penalizes false matches
  const veritasRobustnessIndex = Math.round(
    Math.max(0, Math.min(100, recoveryRatePercent - falseMatchRatePercent * 1.5))
  );

  return {
    sourceSha256: srcDna.sha256,
    transformedTotal: variants.length,
    recoveredLineages,
    recoveryRatePercent,
    distractorTotal: distractors.length,
    falseMatches,
    falseMatchRatePercent,
    veritasRobustnessIndex,
    lineageGraph: {
      rootNode: {
        id: "SRC_ORIGINAL",
        sha256: srcDna.sha256,
        label: "Source Originale Enregistrée",
      },
      edges,
    },
    entries,
  };
}
