export interface TrustScoreInput {
  cryptoValid?: boolean;
  fftAnomalyScore?: number; // 0..100 (higher = suspicious)
  elaTamperScore?: number; // 0..100 (higher = suspicious)
  textAiLikelihood?: number; // 0..100 (higher = suspicious)
  benfordAnomalyScore?: number; // 0..100 (higher = suspicious)
}

export interface VeritasTrustReport {
  trustScore: number; // 0..100 (higher = more authentic)
  verdict: "HIGH_TRUST" | "MODERATE_TRUST" | "SUSPICIOUS" | "CRITICAL_ALERT";
  breakdown: Array<{ dimension: string; score: number; weight: number }>;
}

/**
 * Computes the calibrated Veritas Trust Score (0-100) from all available engines.
 */
export function computeVeritasTrustScore(
  input: TrustScoreInput
): VeritasTrustReport {
  const breakdown: Array<{ dimension: string; score: number; weight: number }> =
    [];

  if (input.cryptoValid !== undefined) {
    breakdown.push({
      dimension: "cryptographic_provenance",
      score: input.cryptoValid ? 100 : 0,
      weight: 0.35,
    });
  }
  if (input.fftAnomalyScore !== undefined) {
    breakdown.push({
      dimension: "spectral_fft2d",
      score: Math.max(0, Math.min(100, 100 - input.fftAnomalyScore)),
      weight: 0.2,
    });
  }
  if (input.elaTamperScore !== undefined) {
    breakdown.push({
      dimension: "ela_pixel_integrity",
      score: Math.max(0, Math.min(100, 100 - input.elaTamperScore)),
      weight: 0.2,
    });
  }
  if (input.textAiLikelihood !== undefined) {
    breakdown.push({
      dimension: "linguistic_authenticity",
      score: Math.max(0, Math.min(100, 100 - input.textAiLikelihood)),
      weight: 0.15,
    });
  }
  if (input.benfordAnomalyScore !== undefined) {
    breakdown.push({
      dimension: "benford_numerical_integrity",
      score: Math.max(0, Math.min(100, 100 - input.benfordAnomalyScore)),
      weight: 0.1,
    });
  }

  if (breakdown.length === 0) {
    return {
      trustScore: 50,
      verdict: "MODERATE_TRUST",
      breakdown: [],
    };
  }

  const totalWeight = breakdown.reduce((acc, b) => acc + b.weight, 0);
  const weightedSum = breakdown.reduce((acc, b) => acc + b.score * b.weight, 0);
  let trustScore = Math.round(weightedSum / totalWeight);

  // Hard cap if cryptographic signature explicitly failed
  if (input.cryptoValid === false) {
    trustScore = Math.min(trustScore, 20);
  }

  let verdict: VeritasTrustReport["verdict"] = "HIGH_TRUST";
  if (trustScore < 35) verdict = "CRITICAL_ALERT";
  else if (trustScore < 60) verdict = "SUSPICIOUS";
  else if (trustScore < 80) verdict = "MODERATE_TRUST";

  return { trustScore, verdict, breakdown };
}
