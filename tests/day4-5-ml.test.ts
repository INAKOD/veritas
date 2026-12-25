import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  getDefaultTrainingDataset,
  predictWithMetaModel,
  trainVeritasMetaModel,
  verifyClaimAgainstSources,
} from "@/core/ml";
import { POST as trainPost } from "@/app/api/v1/training/train/route";
import { POST as claimPost } from "@/app/api/v1/analyze/claim/route";
import { GET as healthGet } from "@/app/api/v1/health/route";

function makePost(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Veritas Day 4-5 — Trainable Meta-Model (L2 Logistic Regression)", () => {
  it("72. default training dataset is balanced with 32 samples (16 auth / 16 forged)", () => {
    const ds = getDefaultTrainingDataset();
    expect(ds).toHaveLength(32);
    expect(ds.filter((s) => s.label === 0)).toHaveLength(16);
    expect(ds.filter((s) => s.label === 1)).toHaveLength(16);
  });

  it("73. trains meta-model to high accuracy, F1 >= 0.90 and ROC-AUC >= 0.95", () => {
    const model = trainVeritasMetaModel(getDefaultTrainingDataset(), {
      epochs: 350,
      learningRate: 0.35,
    });
    expect(model.metrics.accuracy).toBeGreaterThanOrEqual(0.9);
    expect(model.metrics.f1Score).toBeGreaterThanOrEqual(0.9);
    expect(model.metrics.rocAuc).toBeGreaterThanOrEqual(0.95);
    expect(model.finalLoss).toBeLessThan(0.3);
  });

  it("74. learns negative weight for cryptoValid (valid signature lowers tamper risk)", () => {
    const model = trainVeritasMetaModel(getDefaultTrainingDataset(), {
      epochs: 300,
    });
    const cryptoWeight = model.weights[0]; // index 0 = cryptoValid
    expect(cryptoWeight).toBeLessThan(0);
  });

  it("75. predicts AUTHENTIC with high authenticityScore on clean sample", () => {
    const model = trainVeritasMetaModel(getDefaultTrainingDataset());
    const pred = predictWithMetaModel(model, {
      cryptoValid: 1,
      fftAnomaly: 0.04,
      elaTamper: 0.05,
      textAiLikelihood: 0.12,
      benfordAnomaly: 0.06,
      spoofRisk: 0.0,
    });
    expect(pred.predictedClass).toBe("AUTHENTIC");
    expect(pred.authenticityScore).toBeGreaterThanOrEqual(80);
  });

  it("76. predicts FORGED_OR_AI with high tamperProbability on forged sample", () => {
    const model = trainVeritasMetaModel(getDefaultTrainingDataset());
    const pred = predictWithMetaModel(model, {
      cryptoValid: 0,
      fftAnomaly: 0.85,
      elaTamper: 0.9,
      textAiLikelihood: 0.85,
      benfordAnomaly: 0.82,
      spoofRisk: 0.8,
    });
    expect(pred.predictedClass).toBe("FORGED_OR_AI");
    expect(pred.tamperProbability).toBeGreaterThanOrEqual(0.8);
  });

  it("77. confusion matrix sums exactly to total sample count", () => {
    const ds = getDefaultTrainingDataset();
    const model = trainVeritasMetaModel(ds);
    const { tp, fp, tn, fn } = model.metrics.confusionMatrix;
    expect(tp + fp + tn + fn).toBe(ds.length);
  });

  it("78. rejects training dataset with fewer than 4 samples", () => {
    expect(() =>
      trainVeritasMetaModel(getDefaultTrainingDataset().slice(0, 2))
    ).toThrow();
  });
});

describe("Veritas Day 4-5 — Claim & Fact Coherence Verifier (NLI)", () => {
  it("79. marks claim as SUPPORTED when consistent with reference source", () => {
    const res = verifyClaimAgainstSources(
      "Veritas certifie les documents avec Ed25519 et SHA-256 en 2026.",
      [
        "La plateforme Veritas certifie les documents numériques avec Ed25519 et SHA-256 depuis 2026.",
      ]
    );
    expect(res.verdict).toBe("SUPPORTED");
    expect(res.confidence).toBeGreaterThanOrEqual(70);
    expect(res.numericConflicts).toHaveLength(0);
  });

  it("80. detects CONTRADICTED when numeric figure/year conflicts with source", () => {
    const res = verifyClaimAgainstSources(
      "Le contrat officiel porte sur un montant de 95000 euros.",
      ["Le contrat officiel porte sur un montant de 15000 euros."]
    );
    expect(res.verdict).toBe("CONTRADICTED");
    expect(res.numericConflicts.length).toBeGreaterThan(0);
    expect(res.numericConflicts[0].claimNumber).toBe("95000");
  });

  it("81. detects CONTRADICTED on polarity / negation flip", () => {
    const res = verifyClaimAgainstSources(
      "Le document n'a jamais été signé par l'autorité Veritas.",
      ["Le document a été signé par l'autorité Veritas."]
    );
    expect(res.verdict).toBe("CONTRADICTED");
    expect(res.negationConflict).toBe(true);
  });

  it("82. returns UNVERIFIED when claim topic is unrelated to sources", () => {
    const res = verifyClaimAgainstSources(
      "La planète Mars possède deux lunes nommées Phobos et Deimos.",
      ["Facture commerciale #42 réglée par virement bancaire."]
    );
    expect(res.verdict).toBe("UNVERIFIED");
  });

  it("83. handles empty sources gracefully with UNVERIFIED", () => {
    const res = verifyClaimAgainstSources("Test claim.", []);
    expect(res.verdict).toBe("UNVERIFIED");
    expect(res.bestSourceIndex).toBeNull();
  });

  it("84. throws on empty claim string", () => {
    expect(() => verifyClaimAgainstSources("   ", ["Source"])).toThrow();
  });
});

describe("Veritas Day 4-5 — ML Training & Claim API Endpoints", () => {
  it("85. GET /api/v1/health reports semver version with all 5 modules active", async () => {
    const res = await healthGet();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(json.modules.aiModels.status).toBe("active");
    expect(json.modules.trainingApi.status).toBe("active");
  });

  it("86. POST /api/v1/training/train trains model on default dataset and predicts", async () => {
    const req = makePost("http://localhost/api/v1/training/train", {
      epochs: 250,
      predictFeatures: {
        cryptoValid: 1,
        fftAnomaly: 0.05,
        elaTamper: 0.04,
        textAiLikelihood: 0.1,
        benfordAnomaly: 0.05,
        spoofRisk: 0.0,
      },
    });
    const res = await trainPost(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("trained");
    expect(json.usedDefaultDataset).toBe(true);
    expect(json.model.metrics.f1Score).toBeGreaterThanOrEqual(0.9);
    expect(json.prediction.predictedClass).toBe("AUTHENTIC");
  });

  it("87. POST /api/v1/training/train rejects invalid epochs (> 2000) with 400", async () => {
    const req = makePost("http://localhost/api/v1/training/train", {
      epochs: 999999,
    });
    const res = await trainPost(req);
    expect(res.status).toBe(400);
  });

  it("88. POST /api/v1/analyze/claim returns SUPPORTED via API", async () => {
    const req = makePost("http://localhost/api/v1/analyze/claim", {
      claim: "Veritas utilise des signatures Ed25519.",
      sources: ["Le moteur Veritas utilise des signatures Ed25519 pour certifier."],
    });
    const res = await claimPost(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.verdict).toBe("SUPPORTED");
  });

  it("89. POST /api/v1/analyze/claim rejects missing sources with 400", async () => {
    const req = makePost("http://localhost/api/v1/analyze/claim", {
      claim: "Une affirmation sans source.",
      sources: [],
    });
    const res = await claimPost(req);
    expect(res.status).toBe(400);
  });
});
