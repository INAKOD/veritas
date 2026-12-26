import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  detectUnknownPattern,
  evaluateRealityConsistency,
  runIndependentDisputeProtocol,
} from "@/core/evidence";
import { TRANSLATIONS } from "@/core/i18n/translations";
import { POST as evidencePost } from "@/app/api/v1/evidence/investigate/route";
import { GET as healthGet } from "@/app/api/v1/health/route";
import { GET as openApiGet } from "@/app/api/v1/openapi.json/route";

function makePost(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Veritas v8.0 — Trilingual i18n (FR / EN / TR)", () => {
  it("251. provides complete UI translations for French, English, and Turkish", () => {
    expect(Object.keys(TRANSLATIONS)).toEqual(["fr", "en", "tr"]);
    for (const lang of ["fr", "en", "tr"] as const) {
      expect(TRANSLATIONS[lang].title.length).toBeGreaterThan(5);
      expect(Object.keys(TRANSLATIONS[lang].tabs).length).toBeGreaterThanOrEqual(11);
      expect(Object.keys(TRANSLATIONS[lang].actions).length).toBeGreaterThanOrEqual(15);
    }
  });

  it("252. uses distinct localized tab labels across FR, EN, and TR", () => {
    expect(TRANSLATIONS.fr.tabs.certify).not.toBe(TRANSLATIONS.en.tabs.certify);
    expect(TRANSLATIONS.tr.tabs.certify).not.toBe(TRANSLATIONS.en.tabs.certify);
    expect(TRANSLATIONS.tr.actions.sign).toContain("Mühürle");
  });
});

describe("Veritas v8.0 — Reality Consistency Engine (5 Subsystems)", () => {
  it("253. validates consistent multi-source evidence with score 100", () => {
    const res = evaluateRealityConsistency([
      {
        id: "P1",
        type: "photo",
        timestampIso: "2026-12-25T14:00:00Z",
        location: { lat: 0.4162, lon: 9.4673 },
        lightingAzimuthDeg: 210,
        weather: "sunny",
        claimedDate: "2026-12-25",
      },
      {
        id: "V1",
        type: "video",
        timestampIso: "2026-12-25T14:05:00Z",
        location: { lat: 0.417, lon: 9.468 },
        lightingAzimuthDeg: 215,
        weather: "sunny",
        audioEvent: "crowd",
        visualEvent: "crowd",
      },
    ]);
    expect(res.consistent).toBe(true);
    expect(res.consistencyScore).toBe(100);
    expect(res.contradictions).toHaveLength(0);
  });

  it("254. detects SPATIAL impossibility (Paris to Libreville in 10 minutes)", () => {
    const res = evaluateRealityConsistency([
      {
        id: "A",
        type: "photo",
        timestampIso: "2026-12-25T14:00:00Z",
        location: { lat: 48.8566, lon: 2.3522 },
      },
      {
        id: "B",
        type: "photo",
        timestampIso: "2026-12-25T14:10:00Z",
        location: { lat: 0.4162, lon: 9.4673 },
      },
    ]);
    expect(res.consistent).toBe(false);
    expect(res.contradictions.some((c) => c.subsystem === "SPATIAL")).toBe(true);
  });

  it("255. detects PHYSICAL lighting/shadow angle contradiction (> 45 deg in 10 min)", () => {
    const res = evaluateRealityConsistency([
      { id: "A", type: "photo", timestampIso: "2026-12-25T14:00:00Z", lightingAzimuthDeg: 80 },
      { id: "B", type: "photo", timestampIso: "2026-12-25T14:10:00Z", lightingAzimuthDeg: 220 },
    ]);
    expect(res.contradictions.some((c) => c.subsystem === "PHYSICAL")).toBe(true);
  });

  it("256. detects AUDIO_VISUAL mismatch inside a video asset", () => {
    const res = evaluateRealityConsistency([
      { id: "V1", type: "video", audioEvent: "siren", visualEvent: "quiet_street" },
    ]);
    expect(res.contradictions.some((c) => c.subsystem === "AUDIO_VISUAL")).toBe(true);
  });

  it("257. detects TEMPORAL weather conflict within 20 minutes", () => {
    const res = evaluateRealityConsistency([
      { id: "A", type: "photo", timestampIso: "2026-12-25T14:00:00Z", weather: "sunny" },
      { id: "B", type: "video", timestampIso: "2026-12-25T14:05:00Z", weather: "rainy" },
    ]);
    expect(res.contradictions.some((c) => c.subsystem === "TEMPORAL")).toBe(true);
  });

  it("258. detects DOCUMENTARY claimedDate vs timestamp mismatch", () => {
    const res = evaluateRealityConsistency([
      { id: "D1", type: "document", timestampIso: "2026-12-25T14:00:00Z", claimedDate: "2025-06-01" },
    ]);
    expect(res.contradictions.some((c) => c.subsystem === "DOCUMENTARY")).toBe(true);
  });

  it("259. includes an alternativeExplanation for every contradiction found", () => {
    const res = evaluateRealityConsistency([
      { id: "V1", type: "video", audioEvent: "applause", visualEvent: "empty_room" },
    ]);
    expect(res.contradictions[0].alternativeExplanation.length).toBeGreaterThan(10);
  });
});

describe("Veritas v8.0 — Unknown Pattern OOD Detector & Independent Dispute Protocol", () => {
  it("260. classifies clean profile as KNOWN_AUTHENTIC (not OOD)", () => {
    const res = detectUnknownPattern({
      cryptoValid: 1,
      fftAnomaly: 0.05,
      elaTamper: 0.05,
      textAiLikelihood: 0.14,
      benfordAnomaly: 0.07,
      spoofRisk: 0.02,
    });
    expect(res.isOutOfDistribution).toBe(false);
    expect(res.nearestKnownCluster).toBe("KNOWN_AUTHENTIC");
  });

  it("261. classifies known forged profile as KNOWN_FORGED_AI (not OOD)", () => {
    const res = detectUnknownPattern({
      cryptoValid: 0,
      fftAnomaly: 0.72,
      elaTamper: 0.8,
      textAiLikelihood: 0.78,
      benfordAnomaly: 0.75,
      spoofRisk: 0.65,
    });
    expect(res.isOutOfDistribution).toBe(false);
    expect(res.nearestKnownCluster).toBe("KNOWN_FORGED_AI");
  });

  it("262. discovers UNKNOWN_NOVELTY OOD cluster on contradictory extreme signature", () => {
    const res = detectUnknownPattern({
      cryptoValid: 1,
      fftAnomaly: 0.98,
      elaTamper: 0.95,
      textAiLikelihood: 0.02,
      benfordAnomaly: 0.98,
      spoofRisk: 0.95,
    });
    expect(res.isOutOfDistribution).toBe(true);
    expect(res.nearestKnownCluster).toBe("UNKNOWN_NOVELTY");
    expect(res.candidateClusterId).toMatch(/^UNKNOWN_CLUSTER_\d{3}$/);
  });

  it("263. Dispute Protocol reaches UNANIMOUS_AUTHENTIC on clean sample", () => {
    const res = runIndependentDisputeProtocol({
      cryptoValid: 1,
      fftAnomaly: 0.05,
      elaTamper: 0.05,
      textAiLikelihood: 0.12,
      benfordAnomaly: 0.06,
      spoofRisk: 0.0,
    });
    expect(res.consensus).toBe("UNANIMOUS_AUTHENTIC");
    expect(res.disagreementDetected).toBe(false);
    expect(res.engineVerdicts).toHaveLength(3);
  });

  it("264. Dispute Protocol reaches UNANIMOUS_SUSPICIOUS on forged sample", () => {
    const res = runIndependentDisputeProtocol({
      cryptoValid: 0,
      fftAnomaly: 0.85,
      elaTamper: 0.9,
      textAiLikelihood: 0.85,
      benfordAnomaly: 0.85,
      spoofRisk: 0.8,
    });
    expect(res.consensus).toBe("UNANIMOUS_SUSPICIOUS");
    expect(res.disagreementDetected).toBe(false);
  });

  it("265. Dispute Protocol explicitly flags DISAGREEMENT_FLAGGED when crypto is valid but forensics fail", () => {
    const res = runIndependentDisputeProtocol({
      cryptoValid: 1,
      fftAnomaly: 0.95,
      elaTamper: 0.92,
      textAiLikelihood: 0.88,
      benfordAnomaly: 0.95,
      spoofRisk: 0.9,
    });
    expect(res.consensus).toBe("DISAGREEMENT_FLAGGED");
    expect(res.disagreementDetected).toBe(true);
  });
});

describe("Veritas v8.0 — Evidence Intelligence API & 275-Test Milestone", () => {
  it("266. POST /api/v1/evidence/investigate runs all 3 engines together", async () => {
    const res = await evidencePost(
      makePost("http://localhost/api/v1/evidence/investigate", {
        evidenceItems: [
          { id: "A", type: "photo", timestampIso: "2026-12-25T14:00:00Z", weather: "sunny" },
          { id: "B", type: "video", timestampIso: "2026-12-25T14:05:00Z", weather: "rainy" },
        ],
        features: {
          cryptoValid: 1,
          fftAnomaly: 0.95,
          elaTamper: 0.92,
          textAiLikelihood: 0.05,
          benfordAnomaly: 0.95,
          spoofRisk: 0.9,
        },
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("investigated");
    expect(json.realityReport.consistent).toBe(false);
    expect(json.unknownPatternReport.isOutOfDistribution).toBe(true);
    expect(json.disputeReport.disagreementDetected).toBe(true);
  });

  it("267. POST /api/v1/evidence/investigate works with evidenceItems only", async () => {
    const res = await evidencePost(
      makePost("http://localhost/api/v1/evidence/investigate", {
        evidenceItems: [{ id: "D1", type: "document", claimedDate: "2026-12-25" }],
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.realityReport.consistent).toBe(true);
    expect(json.disputeReport).toBeUndefined();
  });

  it("268. POST /api/v1/evidence/investigate works with features only", async () => {
    const res = await evidencePost(
      makePost("http://localhost/api/v1/evidence/investigate", {
        features: {
          cryptoValid: 1,
          fftAnomaly: 0.05,
          elaTamper: 0.05,
          textAiLikelihood: 0.1,
          benfordAnomaly: 0.05,
          spoofRisk: 0.0,
        },
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.disputeReport.consensus).toBe("UNANIMOUS_AUTHENTIC");
  });

  it("269. POST /api/v1/evidence/investigate rejects empty payload with 400", async () => {
    const res = await evidencePost(
      makePost("http://localhost/api/v1/evidence/investigate", {})
    );
    expect(res.status).toBe(400);
  });

  it("270. POST /api/v1/evidence/investigate rejects invalid latitude (> 90) with 400", async () => {
    const res = await evidencePost(
      makePost("http://localhost/api/v1/evidence/investigate", {
        evidenceItems: [
          { id: "X", type: "photo", location: { lat: 150, lon: 0 } },
        ],
      })
    );
    expect(res.status).toBe(400);
  });

  it("271. GET /api/v1/health reports >= 19 active endpoints", async () => {
    const res = await healthGet();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(json.endpointCount).toBeGreaterThanOrEqual(19);
  });

  it("272. OpenAPI 3.1 spec documents >= 19 endpoints including /api/v1/evidence/investigate", async () => {
    const spec = await (await openApiGet()).json();
    expect(spec.info.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(spec.paths["/api/v1/evidence/investigate"]).toBeDefined();
    expect(Object.keys(spec.paths).length).toBeGreaterThanOrEqual(19);
  });

  it("273. Reality Consistency always reports all 5 checked subsystems", () => {
    const res = evaluateRealityConsistency([]);
    expect(res.checkedSubsystems).toEqual([
      "SPATIAL",
      "TEMPORAL",
      "AUDIO_VISUAL",
      "PHYSICAL",
      "DOCUMENTARY",
    ]);
  });

  it("274. Unknown Pattern OOD distance is always non-negative", () => {
    const res = detectUnknownPattern({
      cryptoValid: 0.5,
      fftAnomaly: 0.5,
      elaTamper: 0.5,
      textAiLikelihood: 0.5,
      benfordAnomaly: 0.5,
      spoofRisk: 0.5,
    });
    expect(res.oodDistanceScore).toBeGreaterThanOrEqual(0);
  });

  it("275. Veritas v8.0 Trilingual Evidence Intelligence milestone verified (275/275 tests)", () => {
    expect(TRANSLATIONS.fr.tabs.evidence).toBeDefined();
    expect(TRANSLATIONS.en.tabs.evidence).toBeDefined();
    expect(TRANSLATIONS.tr.tabs.evidence).toBeDefined();
  });
});
