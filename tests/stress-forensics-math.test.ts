import { describe, expect, it } from "vitest";
import {
  analyzeBenford,
  analyzeBinaryMetadata,
  analyzeElaResidual,
  analyzeFft2D,
  analyzeProvenanceDiff,
  analyzeTextForensics,
  computeDHash,
  perceptualSimilarity,
} from "@/core/forensics";

describe("Stress Suite 2A — Benford's Law Natural vs Fraud Series (100 tests)", () => {
  const naturalCases = Array.from({ length: 50 }, (_, i) => [
    i + 1,
    1.04 + (i % 15) * 0.008,
    180 + (i % 5) * 20,
  ] as const);

  it.each(naturalCases)(
    "BENFORD-NAT-%i: exponential base %f (N=%i) conforms to Benford's Law",
    (_idx, base, n) => {
      const series = Array.from({ length: n }, (_, k) => Math.pow(base, k + 1));
      const res = analyzeBenford(series);
      expect(res.sufficientSample).toBe(true);
      expect(["CLOSE_CONFORMITY", "ACCEPTABLE", "MARGINAL"]).toContain(res.conformity);
    }
  );

  const fraudCases = Array.from({ length: 50 }, (_, i) => [
    i + 1,
    700 + (i % 3) * 100,
  ] as const);

  it.each(fraudCases)(
    "BENFORD-FRAUD-%i: clustered fabricated invoices around %i flagged NON_CONFORMITY",
    (_idx, startVal) => {
      const fake = Array.from({ length: 45 }, (_, k) => startVal + k);
      const res = analyzeBenford(fake);
      expect(res.conformity).toBe("NON_CONFORMITY");
      expect(res.anomalyScore).toBeGreaterThanOrEqual(60);
    }
  );
});

describe("Stress Suite 2B — Text Forensics & Provenance Diff (100 tests)", () => {
  const diffCases = Array.from({ length: 100 }, (_, i) => [
    i + 1,
    (i + 1) * 100,
    (i + 1) * 100 + 5000,
  ] as const);

  it.each(diffCases)(
    "DIFF-%i: catches numeric alteration %i -> %i and bounds entropy/burstiness",
    (idx, origAmt, modAmt) => {
      const orig = `Contrat officiel #${idx} validé pour un montant de ${origAmt} EUR.`;
      const mod = `Contrat officiel #${idx} validé pour un montant de ${modAmt} EUR.`;
      const diff = analyzeProvenanceDiff(orig, mod);
      expect(diff.verdict).toBe("CRITICAL_NUMERIC_OR_AI_REWRITE");
      expect(diff.numericChanges.numbersAltered).toBe(true);

      const stats = analyzeTextForensics(orig);
      expect(stats.charEntropy).toBeGreaterThan(0);
      expect(stats.aiLikelihoodScore).toBeGreaterThanOrEqual(0);
      expect(stats.aiLikelihoodScore).toBeLessThanOrEqual(100);
    }
  );
});

describe("Stress Suite 2C — Binary Metadata Forensics (100 tests)", () => {
  const pdfCases = Array.from({ length: 50 }, (_, i) => [
    i + 1,
    (i % 4) + 2, // 2..5 %%EOF markers
  ] as const);

  it.each(pdfCases)(
    "META-PDF-%i: detects %i incremental %%EOF markers in modified PDF",
    (idx, eofCount) => {
      const eofs = Array.from({ length: eofCount }, () => "%%EOF").join("\n");
      const buf = Buffer.from(
        `%PDF-1.7\n<< /Producer (Adobe Photoshop ${idx}) /CreationDate (D:20250101) /ModDate (D:20261226) >>\n${eofs}`,
        "latin1"
      );
      const res = analyzeBinaryMetadata(buf, { declaredFormat: "pdf" });
      expect(res.detectedFormat).toBe("PDF");
      expect(res.pdfDetails?.eofMarkerCount).toBe(eofCount);
      expect(res.pdfDetails?.incrementalEditsDetected).toBe(true);
      expect(res.verdict).toBe("EDITED_OR_AI_TRACES");
    }
  );

  const aiTags = [
    ["ComfyUI", "ComfyUI"],
    ["Midjourney v6", "Midjourney"],
    ["Adobe Firefly", "Adobe Firefly"],
    ["Google Imagen", "Google Imagen / Gemini"],
    ["Steps: 30, Sampler: Euler, Negative prompt: blurry", "Stable Diffusion / Automatic1111"],
  ] as const;

  const pngCases = Array.from({ length: 50 }, (_, i) => [
    i + 1,
    aiTags[i % aiTags.length][0],
    aiTags[i % aiTags.length][1],
  ] as const);

  it.each(pngCases)(
    "META-AI-%i: detects AI generator marker (%s)",
    (_idx, rawTag, expectedName) => {
      const buf = Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        Buffer.from(`tEXt ${rawTag}`, "latin1"),
      ]);
      const res = analyzeBinaryMetadata(buf, { declaredFormat: "png" });
      expect(res.detectedFormat).toBe("PNG");
      expect(res.aiGeneratorSignatures).toContain(expectedName);
    }
  );
});

describe("Stress Suite 2D — FFT 2D, ELA Heatmap & dHash Invariants (50 tests)", () => {
  const imgCases = Array.from({ length: 50 }, (_, i) => [
    i + 1,
    10 + (i % 25), // brightness delta
  ] as const);

  it.each(imgCases)(
    "IMG-%i: FFT 2D, ELA bounds & dHash resilience under +%i brightness",
    (idx, delta) => {
      const mat = Array.from({ length: 16 }, (_, y) =>
        Array.from({ length: 16 }, (_, x) =>
          Math.min(255, Math.round(((x + y + (idx % 5)) / 36) * 200 + 15))
        )
      );
      const bright = mat.map((r) => r.map((v) => Math.min(255, v + delta)));
      const fft = analyzeFft2D(mat);
      const ela = analyzeElaResidual(mat, 4);
      const sim = perceptualSimilarity(computeDHash(mat), computeDHash(bright));

      expect(fft.size).toBe(16);
      expect(ela.tamperScore).toBeGreaterThanOrEqual(0);
      expect(ela.tamperScore).toBeLessThanOrEqual(100);
      expect(sim.verdict).toBe("IDENTICAL_OR_NEAR_DUPLICATE");
    }
  );
});
