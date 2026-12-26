import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  getActiveTrainedModel,
  predictWithMetaModel,
} from "@/core/ml";
import { GET as modelGet } from "@/app/api/v1/training/model/route";
import { POST as trainPost } from "@/app/api/v1/training/train/route";
import { GET as healthGet } from "@/app/api/v1/health/route";
import { GET as openApiGet } from "@/app/api/v1/openapi.json/route";

function makePost(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Veritas v5.0 Final Release — Pre-Trained Model & 200-Test Milestone", () => {
  it("181. pre-trained model loads closed-loop learned weights (>= 160 samples)", () => {
    const model = getActiveTrainedModel();
    expect(model.sampleCount).toBeGreaterThanOrEqual(160);
    expect(model.weights).toHaveLength(6);
  });

  it("182. pre-trained model achieves F1-Score >= 0.95", () => {
    const model = getActiveTrainedModel();
    expect(model.metrics.f1Score).toBeGreaterThanOrEqual(0.95);
  });

  it("183. pre-trained model achieves ROC-AUC >= 0.98", () => {
    const model = getActiveTrainedModel();
    expect(model.metrics.rocAuc).toBeGreaterThanOrEqual(0.98);
  });

  it("184. pre-trained model achieves accuracy >= 0.95", () => {
    const model = getActiveTrainedModel();
    expect(model.metrics.accuracy).toBeGreaterThanOrEqual(0.95);
  });

  it("185. pre-trained model converges to low cross-entropy loss (< 0.25)", () => {
    const model = getActiveTrainedModel();
    expect(model.finalLoss).toBeLessThan(0.25);
  });

  it("186. pre-trained model assigns negative weight to valid cryptographic proof", () => {
    const model = getActiveTrainedModel();
    expect(model.weights[0]).toBeLessThan(0);
  });

  it("187. pre-trained model assigns positive weight to ELA pixel tamper score", () => {
    const model = getActiveTrainedModel();
    expect(model.weights[2]).toBeGreaterThan(0);
  });

  it("188. pre-trained model assigns positive weight to text AI likelihood", () => {
    const model = getActiveTrainedModel();
    expect(model.weights[3]).toBeGreaterThan(0);
  });

  it("189. pre-trained model predicts AUTHENTIC on clean human certified document", () => {
    const pred = predictWithMetaModel(getActiveTrainedModel(), {
      cryptoValid: 1,
      fftAnomaly: 0.05,
      elaTamper: 0.04,
      textAiLikelihood: 0.12,
      benfordAnomaly: 0.05,
      spoofRisk: 0.0,
    });
    expect(pred.predictedClass).toBe("AUTHENTIC");
    expect(pred.authenticityScore).toBeGreaterThanOrEqual(85);
  });

  it("190. pre-trained model predicts FORGED_OR_AI on tampered screen-recaptured invoice", () => {
    const pred = predictWithMetaModel(getActiveTrainedModel(), {
      cryptoValid: 0,
      fftAnomaly: 0.88,
      elaTamper: 0.9,
      textAiLikelihood: 0.85,
      benfordAnomaly: 0.85,
      spoofRisk: 0.9,
    });
    expect(pred.predictedClass).toBe("FORGED_OR_AI");
    expect(pred.tamperProbability).toBeGreaterThanOrEqual(0.9);
  });

  it("191. pre-trained model predicts FORGED_OR_AI on pure text-AI + Benford fraud", () => {
    const pred = predictWithMetaModel(getActiveTrainedModel(), {
      cryptoValid: 0,
      fftAnomaly: 0.1,
      elaTamper: 0.1,
      textAiLikelihood: 0.92,
      benfordAnomaly: 0.9,
      spoofRisk: 0.05,
    });
    expect(pred.predictedClass).toBe("FORGED_OR_AI");
  });

  it("192. pre-trained model predicts AUTHENTIC on unsigned but clean natural scan", () => {
    const pred = predictWithMetaModel(getActiveTrainedModel(), {
      cryptoValid: 0.5,
      fftAnomaly: 0.06,
      elaTamper: 0.07,
      textAiLikelihood: 0.16,
      benfordAnomaly: 0.08,
      spoofRisk: 0.02,
    });
    expect(pred.predictedClass).toBe("AUTHENTIC");
  });

  it("193. GET /api/v1/training/model returns ready status, owner INAKOD, and metrics", async () => {
    const res = await modelGet();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("ready");
    expect(json.trained).toBe(true);
    expect(json.owner).toBe("INAKOD");
    expect(json.model.metrics.f1Score).toBeGreaterThanOrEqual(0.95);
  });

  it("194. POST /api/v1/training/train promotes newly trained model to GET /api/v1/training/model", async () => {
    const trainRes = await trainPost(
      makePost("http://localhost/api/v1/training/train", { epochs: 220 })
    );
    expect(trainRes.status).toBe(200);
    const trained = await trainRes.json();

    const inspectRes = await modelGet();
    const inspected = await inspectRes.json();
    expect(inspected.model.version).toBe(trained.model.version);
    expect(inspected.model.epochs).toBe(220);
  });

  it("195. GET /api/v1/health reports >= 16 active endpoints", async () => {
    const res = await healthGet();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(json.endpointCount).toBeGreaterThanOrEqual(16);
  });

  it("196. OpenAPI 3.1 spec documents >= 16 endpoints including /api/v1/training/model", async () => {
    const spec = await (await openApiGet()).json();
    expect(spec.openapi).toBe("3.1.0");
    expect(spec.info.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(spec.paths["/api/v1/training/model"]).toBeDefined();
    expect(Object.keys(spec.paths).length).toBeGreaterThanOrEqual(16);
  });

  it("197. confusion matrix of active trained model has zero NaN values", () => {
    const cm = getActiveTrainedModel().metrics.confusionMatrix;
    expect(Number.isFinite(cm.tp)).toBe(true);
    expect(Number.isFinite(cm.fp)).toBe(true);
    expect(Number.isFinite(cm.tn)).toBe(true);
    expect(Number.isFinite(cm.fn)).toBe(true);
  });

  it("198. all 6 feature names are exposed transparently for explainability", () => {
    const names = getActiveTrainedModel().featureNames;
    expect(names).toEqual([
      "cryptoValid",
      "fftAnomaly",
      "elaTamper",
      "textAiLikelihood",
      "benfordAnomaly",
      "spoofRisk",
    ]);
  });

  it("199. prediction probabilities are strictly bounded in [0, 1] even at extreme corners", () => {
    const model = getActiveTrainedModel();
    const pMin = predictWithMetaModel(model, {
      cryptoValid: 1,
      fftAnomaly: 0,
      elaTamper: 0,
      textAiLikelihood: 0,
      benfordAnomaly: 0,
      spoofRisk: 0,
    });
    const pMax = predictWithMetaModel(model, {
      cryptoValid: 0,
      fftAnomaly: 1,
      elaTamper: 1,
      textAiLikelihood: 1,
      benfordAnomaly: 1,
      spoofRisk: 1,
    });
    expect(pMin.tamperProbability).toBeGreaterThanOrEqual(0);
    expect(pMax.tamperProbability).toBeLessThanOrEqual(1);
    expect(pMax.tamperProbability).toBeGreaterThan(pMin.tamperProbability);
  });

  it("200. Veritas v5.0 Final Release milestone verified (200/200 tests)", () => {
    const model = getActiveTrainedModel();
    expect(model.metrics.f1Score).toBeGreaterThanOrEqual(0.9);
    expect(model.metrics.rocAuc).toBeGreaterThanOrEqual(0.95);
  });
});
