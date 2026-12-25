import { describe, expect, it } from "vitest";
import {
  buildMerkleTree,
  createVeritasCertificate,
  getMerkleProof,
  sha256,
  verifyMerkleProof,
  verifyVeritasCertificate,
} from "@/core/crypto";
import {
  analyzeBenford,
  analyzeElaResidual,
  analyzeFft2D,
  analyzeTextForensics,
  computeDHash,
  perceptualSimilarity,
} from "@/core/forensics";
import { runAdversarialBenchmark } from "@/core/ml";
import { analyzeLiveFrame } from "@/core/vision";
import {
  GET as benchmarkGet,
  POST as benchmarkPost,
} from "@/app/api/v1/benchmark/run/route";

describe("Veritas Day 6 — Adversarial Stress-Tests & Benchmark Suite", () => {
  it("90. full live adversarial benchmark passes 10/10 cases (100%)", () => {
    const report = runAdversarialBenchmark();
    expect(report.totalCases).toBe(10);
    expect(report.passedCases).toBe(10);
    expect(report.passRatePercent).toBe(100);
    expect(report.metaModelF1).toBeGreaterThanOrEqual(0.9);
  });

  it("91. POST /api/v1/benchmark/run returns 200 with 100% pass rate", async () => {
    const res = await benchmarkPost();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("completed");
    expect(json.report.passRatePercent).toBe(100);
  });

  it("92. GET /api/v1/benchmark/run also returns 200 for easy browser/recruiter checks", async () => {
    const res = await benchmarkGet();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.report.totalCases).toBe(10);
  });

  it("93. Adversarial: detects invisible zero-width space injection in certified text", () => {
    const original = "Contrat approuvé sans réserve.";
    const zeroWidthAttack = "Contrat approuvé\u200B sans réserve.";
    const cert = createVeritasCertificate({
      title: "ZeroWidth.txt",
      author: "INAKOD",
      aiInvolvement: "none",
      content: original,
    });
    const res = verifyVeritasCertificate(cert, { content: zeroWidthAttack });
    expect(res.valid).toBe(false);
    expect(res.verdict).toBe("TAMPERED");
  });

  it("94. Adversarial: detects homoglyph attack (Cyrillic 'а' replacing Latin 'a')", () => {
    const original = "Banque centrale: 10000 EUR";
    const homoglyph = "B\u0430nque centrale: 10000 EUR"; // Cyrillic а
    const cert = createVeritasCertificate({
      title: "Homoglyph.txt",
      author: "INAKOD",
      aiInvolvement: "none",
      content: original,
    });
    const res = verifyVeritasCertificate(cert, { content: homoglyph });
    expect(res.valid).toBe(false);
    expect(res.verdict).toBe("TAMPERED");
  });

  it("95. Adversarial: detects single dropped file in a 25-file Merkle-sealed project", () => {
    const files = Array.from({ length: 25 }, (_, i) => ({
      path: `src/module_${i}.ts`,
      content: `export const id = ${i};`,
    }));
    const cert = createVeritasCertificate({
      title: "LargeProject",
      author: "INAKOD",
      aiInvolvement: "assisted",
      files,
    });
    const dropped = files.slice(0, 24);
    const res = verifyVeritasCertificate(cert, { files: dropped });
    expect(res.valid).toBe(false);
    expect(res.verdict).toBe("TAMPERED");
  });

  it("96. Adversarial: detects single extra backdoor file added to sealed project", () => {
    const files = [
      { path: "index.ts", content: "console.log('ok')" },
      { path: "auth.ts", content: "export const secure = true;" },
    ];
    const cert = createVeritasCertificate({
      title: "App",
      author: "INAKOD",
      aiInvolvement: "none",
      files,
    });
    const withBackdoor = [
      ...files,
      { path: "backdoor.ts", content: "exfiltrate()" },
    ];
    const res = verifyVeritasCertificate(cert, { files: withBackdoor });
    expect(res.valid).toBe(false);
    expect(res.verdict).toBe("TAMPERED");
  });

  it("97. Adversarial: Merkle proof rejects swapped sibling hash", () => {
    const entries = [
      { path: "a.txt", sha256: sha256("A") },
      { path: "b.txt", sha256: sha256("B") },
      { path: "c.txt", sha256: sha256("C") },
      { path: "d.txt", sha256: sha256("D") },
    ];
    const tree = buildMerkleTree(entries);
    const proof = getMerkleProof(tree, "a.txt");
    const corrupted = proof.map((step, idx) =>
      idx === 0 ? { ...step, hash: sha256("TAMPERED") } : step
    );
    expect(
      verifyMerkleProof("a.txt", entries[0].sha256, corrupted, tree.root)
    ).toBe(false);
  });

  it("98. Adversarial: detects corrupted base64 Ed25519 signature", () => {
    const cert = createVeritasCertificate({
      title: "Signed.txt",
      author: "INAKOD",
      aiInvolvement: "none",
      content: "OK",
    });
    const forged = { ...cert, signatureBase64: "AAAA" + cert.signatureBase64.slice(4) };
    const res = verifyVeritasCertificate(forged, { content: "OK" });
    expect(res.valid).toBe(false);
    expect(res.verdict).toBe("INVALID_SIGNATURE");
  });

  it("99. Adversarial: dHash survives mild additive pixel noise (<= +/- 4)", () => {
    const base = Array.from({ length: 32 }, (_, y) =>
      Array.from({ length: 32 }, (_, x) => Math.round(((x + y) / 64) * 200 + 25))
    );
    const noisy = base.map((row, y) =>
      row.map((v, x) => Math.max(0, Math.min(255, v + (((x * 7 + y * 13) % 7) - 3))))
    );
    const sim = perceptualSimilarity(computeDHash(base), computeDHash(noisy));
    expect(sim.verdict).toBe("IDENTICAL_OR_NEAR_DUPLICATE");
  });

  it("100. Adversarial: ELA catches sharp copy-paste splice even on 64x64 image", () => {
    const img = Array.from({ length: 64 }, (_, y) =>
      Array.from({ length: 64 }, (_, x) => Math.round(((x + y) / 128) * 200 + 20))
    );
    for (let y = 20; y < 32; y++) {
      for (let x = 32; x < 44; x++) {
        img[y][x] = (x + y) % 2 === 0 ? 255 : 0;
      }
    }
    const ela = analyzeElaResidual(img, 8);
    expect(ela.tamperScore).toBeGreaterThanOrEqual(45);
    expect(ela.suspiciousBlockCount).toBeGreaterThan(0);
  });

  it("101. Adversarial: FFT 2D handles non-square rectangular matrix via auto-padding", () => {
    const rect = Array.from({ length: 12 }, (_, y) =>
      Array.from({ length: 24 }, (_, x) => Math.round((x + y) * 5))
    );
    const res = analyzeFft2D(rect);
    expect(res.size).toBe(32);
    expect(res.totalEnergy).toBeGreaterThan(0);
  });

  it("102. Adversarial: Benford detects uniform-random digits (non-Benford distribution)", () => {
    // Equal counts of leading digits 1..9 violates Benford's logarithmic decay
    const uniform: number[] = [];
    for (let d = 1; d <= 9; d++) {
      for (let k = 0; k < 15; k++) {
        uniform.push(d * 100 + k);
      }
    }
    const res = analyzeBenford(uniform);
    expect(res.conformity).toBe("NON_CONFORMITY");
    expect(res.anomalyScore).toBeGreaterThanOrEqual(60);
  });

  it("103. Adversarial: Text forensics handles multilingual UTF-8 / accented French cleanly", () => {
    const french =
      "Événement exceptionnel à Libreville ! L'équipe d'ingénieurs a certifié 120 documents officiels sans aucune erreur. Pourquoi ? Parce que la preuve mathématique ne ment jamais.";
    const res = analyzeTextForensics(french);
    expect(res.wordCount).toBeGreaterThan(20);
    expect(res.charEntropy).toBeGreaterThan(3.5);
    expect(res.humanAuthenticityScore).toBeGreaterThanOrEqual(0);
  });

  it("104. Adversarial: Live-frame handles completely black sensor-covered camera gracefully", () => {
    const black = Array.from({ length: 16 }, () => Array(16).fill(0));
    const res = analyzeLiveFrame(black);
    expect(res.isRealPaperLikely).toBe(false);
    expect(res.quality.exposureStatus).toBe("UNDEREXPOSED");
  });

  it("105. Adversarial: Performance budget — full adversarial benchmark finishes under 500ms", () => {
    const report = runAdversarialBenchmark();
    expect(report.durationMs).toBeLessThan(500);
  });
});
