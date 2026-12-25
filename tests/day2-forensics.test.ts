import { describe, expect, it } from "vitest";
import {
  analyzeBenford,
  analyzeElaResidual,
  analyzeFft2D,
  analyzeTextForensics,
  BENFORD_EXPECTED,
  computeDHash,
  computeVeritasTrustScore,
  extractNumbersFromText,
  fft1d,
  hammingDistanceHex,
  perceptualSimilarity,
  shannonEntropy,
} from "@/core/forensics";

function makeSmoothGradient(size: number): number[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) =>
      Math.round(((x + y) / (2 * size)) * 220 + 15)
    )
  );
}

function makePeriodicMoire(size: number): number[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) =>
      Math.round(128 + 90 * Math.sin((2 * Math.PI * x) / 4) * Math.cos((2 * Math.PI * y) / 4))
    )
  );
}

function makeTamperedMatrix(size: number): number[][] {
  const mat = makeSmoothGradient(size);
  // Inject high-frequency spliced checkerboard anomaly in a small patch
  for (let y = 4; y < 12 && y < size - 1; y++) {
    for (let x = 4; x < 12 && x < size - 1; x++) {
      mat[y][x] = (x + y) % 2 === 0 ? 250 : 5;
    }
  }
  return mat;
}

describe("Veritas Day 2 — 2D FFT & Moiré Spectral Forensics", () => {
  it("24. computes exact 1D FFT of a constant signal (all energy in DC bin 0)", () => {
    const res = fft1d([
      { re: 1, im: 0 },
      { re: 1, im: 0 },
      { re: 1, im: 0 },
      { re: 1, im: 0 },
    ]);
    expect(res[0].re).toBeCloseTo(4, 5);
    expect(res[1].re).toBeCloseTo(0, 5);
    expect(res[2].re).toBeCloseTo(0, 5);
    expect(res[3].re).toBeCloseTo(0, 5);
  });

  it("25. rejects non-power-of-2 length in fft1d", () => {
    expect(() =>
      fft1d([
        { re: 1, im: 0 },
        { re: 2, im: 0 },
        { re: 3, im: 0 },
      ])
    ).toThrow();
  });

  it("26. detects periodic Moiré / screen-recapture peaks in 2D FFT", () => {
    const moire = makePeriodicMoire(32);
    const analysis = analyzeFft2D(moire);
    expect(analysis.moireSuspected).toBe(true);
    expect(analysis.peakToMeanRatio).toBeGreaterThan(14);
    expect(analysis.aiSpectralAnomalyScore).toBeGreaterThanOrEqual(45);
  });

  it("27. reports lower spectral peak ratio on a smooth natural gradient than on Moiré", () => {
    const smooth = analyzeFft2D(makeSmoothGradient(32));
    const moire = analyzeFft2D(makePeriodicMoire(32));
    expect(smooth.peakToMeanRatio).toBeLessThan(moire.peakToMeanRatio);
    expect(smooth.lowFreqRatio).toBeGreaterThan(0.5);
  });

  it("28. throws on empty pixel matrix in analyzeFft2D", () => {
    expect(() => analyzeFft2D([])).toThrow();
  });
});

describe("Veritas Day 2 — ELA / SRM Residual Heatmap Forensics", () => {
  it("29. produces low tamperScore on a uniform smooth image", () => {
    const uniform = makeSmoothGradient(32);
    const res = analyzeElaResidual(uniform, 4);
    expect(res.tamperScore).toBeLessThan(25);
    expect(res.heatmap).toHaveLength(res.blockGridRows);
    expect(res.heatmap[0]).toHaveLength(res.blockGridCols);
  });

  it("30. flags localized spliced high-frequency patch with high tamperScore", () => {
    const tampered = makeTamperedMatrix(32);
    const res = analyzeElaResidual(tampered, 4);
    expect(res.tamperScore).toBeGreaterThanOrEqual(45);
    expect(res.suspiciousBlockCount).toBeGreaterThan(0);
    expect(res.maxZScore).toBeGreaterThan(2.0);
  });

  it("31. normalizes all heatmap cells strictly within [0, 1]", () => {
    const res = analyzeElaResidual(makeTamperedMatrix(32), 4);
    for (const row of res.heatmap) {
      for (const cell of row) {
        expect(cell).toBeGreaterThanOrEqual(0);
        expect(cell).toBeLessThanOrEqual(1);
      }
    }
  });

  it("32. rejects matrices smaller than 4x4 in analyzeElaResidual", () => {
    expect(() => analyzeElaResidual([[1, 2], [3, 4]])).toThrow();
  });
});

describe("Veritas Day 2 — Benford's Law Numerical Forensics", () => {
  it("33. theoretical Benford probabilities sum to 1.0", () => {
    const sum = Object.values(BENFORD_EXPECTED).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1.0, 6);
    expect(BENFORD_EXPECTED[1]).toBeCloseTo(0.301, 3);
  });

  it("34. passes CLOSE_CONFORMITY on natural exponential/Benford financial data", () => {
    // Powers of 1.07 naturally follow Benford's Law across orders of magnitude
    const natural = Array.from({ length: 200 }, (_, i) => Math.pow(1.07, i + 1));
    const res = analyzeBenford(natural);
    expect(res.sufficientSample).toBe(true);
    expect(["CLOSE_CONFORMITY", "ACCEPTABLE"]).toContain(res.conformity);
    expect(res.anomalyScore).toBeLessThan(35);
  });

  it("35. detects NON_CONFORMITY on fabricated numbers clustered on 8 and 9", () => {
    const fabricated = Array.from({ length: 60 }, (_, i) =>
      i % 2 === 0 ? 850 + i : 920 + i
    );
    const res = analyzeBenford(fabricated);
    expect(res.sufficientSample).toBe(true);
    expect(res.conformity).toBe("NON_CONFORMITY");
    expect(res.anomalyScore).toBeGreaterThanOrEqual(60);
    expect(res.klDivergence).toBeGreaterThan(0.5);
  });

  it("36. marks INSUFFICIENT_DATA when fewer than 20 positive numbers are provided", () => {
    const res = analyzeBenford([12, 45, 78, 102]);
    expect(res.sufficientSample).toBe(false);
    expect(res.conformity).toBe("INSUFFICIENT_DATA");
  });

  it("37. extracts numeric values cleanly from French/English invoice text", () => {
    const nums = extractNumbersFromText(
      "Facture #1042: 125.50 EUR, TVA 25,10 EUR, Total 150.60 EUR."
    );
    expect(nums).toEqual([1042, 125.5, 25.1, 150.6]);
  });
});

describe("Veritas Day 2 — Shannon Entropy, Burstiness & Text Forensics", () => {
  it("38. computes 0 entropy for a constant symbol stream and 1 bit for balanced binary", () => {
    expect(shannonEntropy(["a", "a", "a", "a"])).toBe(0);
    expect(shannonEntropy(["0", "1", "0", "1"])).toBeCloseTo(1.0, 6);
  });

  it("39. measures higher burstiness on varied human prose than on uniform AI-like sentences", () => {
    const humanLike =
      "Incroyable ! Hier soir, j'ai testé Veritas sur trois factures papier complètement froissées et mal éclairées. Résultat ? Zéro erreur. Même quand mon collègue a tenté de modifier un seul chiffre dans le total annuel pour piéger le système, l'algorithme a sonné l'alarme en moins d'une seconde.";
    const uniformAiLike =
      "Le système analyse les documents numériques avec une grande précision technique. Le module vérifie les métadonnées internes avec une grande rigueur analytique. Le moteur calcule les indicateurs statistiques avec une grande fiabilité globale. Le service génère les rapports complets avec une grande clarté visuelle.";

    const humanRes = analyzeTextForensics(humanLike);
    const aiRes = analyzeTextForensics(uniformAiLike);

    expect(humanRes.burstiness).toBeGreaterThan(aiRes.burstiness);
    expect(aiRes.aiLikelihoodScore).toBeGreaterThan(humanRes.aiLikelihoodScore);
  });

  it("40. detects high 3-gram repetition rate in repetitive synthetic text", () => {
    const repetitive =
      "En conclusion il est important de noter que la solution fonctionne. En conclusion il est important de noter que le modèle valide. En conclusion il est important de noter que le score augmente.";
    const res = analyzeTextForensics(repetitive);
    expect(res.repetitionRate).toBeGreaterThan(0.15);
  });
});

describe("Veritas Day 2 — Perceptual Hashing (dHash) & Hamming Distance", () => {
  it("41. returns identical 16-hex-char dHash and 0 Hamming distance for identical images", () => {
    const img = makeSmoothGradient(32);
    const h1 = computeDHash(img);
    const h2 = computeDHash(img);
    expect(h1).toMatch(/^[0-9a-f]{16}$/);
    expect(hammingDistanceHex(h1, h2)).toBe(0);
  });

  it("42. stays resilient (IDENTICAL_OR_NEAR_DUPLICATE) under uniform brightness shift", () => {
    const img = makeSmoothGradient(32);
    const brighter = img.map((row) => row.map((v) => Math.min(255, v + 20)));
    const sim = perceptualSimilarity(computeDHash(img), computeDHash(brighter));
    expect(sim.verdict).toBe("IDENTICAL_OR_NEAR_DUPLICATE");
    expect(sim.similarityPercent).toBeGreaterThanOrEqual(90);
  });

  it("43. distinguishes completely inverted/different images via Hamming distance", () => {
    const img = makeSmoothGradient(32);
    const inverted = img.map((row) => row.map((v) => 255 - v));
    const sim = perceptualSimilarity(computeDHash(img), computeDHash(inverted));
    expect(sim.verdict).toBe("DIFFERENT");
    expect(sim.hammingDistance).toBeGreaterThan(20);
  });
});

describe("Veritas Day 2 — Trust Score Aggregator", () => {
  it("44. outputs HIGH_TRUST when all forensic & crypto dimensions are clean", () => {
    const report = computeVeritasTrustScore({
      cryptoValid: true,
      fftAnomalyScore: 5,
      elaTamperScore: 8,
      textAiLikelihood: 15,
      benfordAnomalyScore: 10,
    });
    expect(report.verdict).toBe("HIGH_TRUST");
    expect(report.trustScore).toBeGreaterThanOrEqual(85);
  });

  it("45. hard-caps score to CRITICAL_ALERT (<= 20) whenever crypto signature fails", () => {
    const report = computeVeritasTrustScore({
      cryptoValid: false,
      fftAnomalyScore: 0,
      elaTamperScore: 0,
      textAiLikelihood: 0,
    });
    expect(report.verdict).toBe("CRITICAL_ALERT");
    expect(report.trustScore).toBeLessThanOrEqual(20);
  });
});
