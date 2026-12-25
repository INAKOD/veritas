export interface BenfordDigitStat {
  digit: number;
  expectedRatio: number;
  observedRatio: number;
  observedCount: number;
  deviation: number;
}

export interface BenfordAnalysis {
  sampleSize: number;
  sufficientSample: boolean;
  chiSquared: number;
  meanAbsoluteDeviation: number;
  klDivergence: number;
  conformity: "CLOSE_CONFORMITY" | "ACCEPTABLE" | "MARGINAL" | "NON_CONFORMITY" | "INSUFFICIENT_DATA";
  anomalyScore: number; // 0..100 (higher = more suspicious)
  digits: BenfordDigitStat[];
  interpretation: string;
}

/**
 * Theoretical Benford's Law distribution: P(d) = log10(1 + 1/d) for d in 1..9.
 */
export const BENFORD_EXPECTED: Record<number, number> = {
  1: Math.log10(1 + 1 / 1),
  2: Math.log10(1 + 1 / 2),
  3: Math.log10(1 + 1 / 3),
  4: Math.log10(1 + 1 / 4),
  5: Math.log10(1 + 1 / 5),
  6: Math.log10(1 + 1 / 6),
  7: Math.log10(1 + 1 / 7),
  8: Math.log10(1 + 1 / 8),
  9: Math.log10(1 + 1 / 9),
};

/**
 * Extracts positive numeric values from arbitrary text (invoices, reports, tables).
 */
export function extractNumbersFromText(text: string): number[] {
  const matches = text.match(/\b\d+(?:[.,]\d+)?\b/g) ?? [];
  const nums: number[] = [];
  for (const raw of matches) {
    const parsed = Number(raw.replace(",", "."));
    if (Number.isFinite(parsed) && parsed > 0) {
      nums.push(parsed);
    }
  }
  return nums;
}

function getLeadingDigit(value: number): number | null {
  const abs = Math.abs(value);
  if (!Number.isFinite(abs) || abs === 0) return null;
  const str = abs.toExponential(6);
  const first = Number(str[0]);
  return first >= 1 && first <= 9 ? first : null;
}

/**
 * Runs a full Benford's Law statistical audit (Chi-Squared, MAD, KL-Divergence)
 * to detect fabricated or AI-hallucinated numerical tables/financial documents.
 */
export function analyzeBenford(values: number[]): BenfordAnalysis {
  const counts: Record<number, number> = {
    1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0,
  };

  let sampleSize = 0;
  for (const v of values) {
    const d = getLeadingDigit(v);
    if (d !== null) {
      counts[d]++;
      sampleSize++;
    }
  }

  const digits: BenfordDigitStat[] = [];
  let chiSquared = 0;
  let sumAbsDev = 0;
  let klDivergence = 0;

  for (let d = 1; d <= 9; d++) {
    const expectedRatio = BENFORD_EXPECTED[d];
    const observedCount = counts[d];
    const observedRatio = sampleSize > 0 ? observedCount / sampleSize : 0;
    const expectedCount = expectedRatio * sampleSize;
    const deviation = observedRatio - expectedRatio;

    if (sampleSize > 0) {
      chiSquared += (observedCount - expectedCount) ** 2 / expectedCount;
      sumAbsDev += Math.abs(deviation);
      if (observedRatio > 0) {
        klDivergence += observedRatio * Math.log(observedRatio / expectedRatio);
      }
    }

    digits.push({
      digit: d,
      expectedRatio: Number(expectedRatio.toFixed(4)),
      observedRatio: Number(observedRatio.toFixed(4)),
      observedCount,
      deviation: Number(deviation.toFixed(4)),
    });
  }

  const mad = sumAbsDev / 9;
  const sufficientSample = sampleSize >= 20;

  // Nigrini (2012) MAD thresholds for first-digit Benford conformity
  let conformity: BenfordAnalysis["conformity"] = "INSUFFICIENT_DATA";
  let anomalyScore = 0;
  let interpretation =
    "Échantillon numérique insuffisant (< 20 nombres) pour appliquer la Loi de Benford de façon fiable.";

  if (sufficientSample) {
    if (mad <= 0.006) {
      conformity = "CLOSE_CONFORMITY";
      anomalyScore = Math.round((mad / 0.006) * 15);
      interpretation =
        "Conformité stricte à la Loi de Benford : distribution numérique naturelle.";
    } else if (mad <= 0.012) {
      conformity = "ACCEPTABLE";
      anomalyScore = Math.round(15 + ((mad - 0.006) / 0.006) * 20);
      interpretation =
        "Conformité acceptable à la Loi de Benford : aucune anomalie majeure.";
    } else if (mad <= 0.015) {
      conformity = "MARGINAL";
      anomalyScore = Math.round(35 + ((mad - 0.012) / 0.003) * 25);
      interpretation =
        "Conformité marginale : certains chiffres dévient de la distribution naturelle.";
    } else {
      conformity = "NON_CONFORMITY";
      anomalyScore = Math.round(Math.min(100, 60 + (mad - 0.015) * 900));
      interpretation =
        "Non-conformité à la Loi de Benford : forte suspicion de chiffres fabriqués, arrondis artificiellement ou générés par IA.";
    }
  }

  return {
    sampleSize,
    sufficientSample,
    chiSquared: Number(chiSquared.toFixed(3)),
    meanAbsoluteDeviation: Number(mad.toFixed(5)),
    klDivergence: Number(klDivergence.toFixed(5)),
    conformity,
    anomalyScore,
    digits,
    interpretation,
  };
}
