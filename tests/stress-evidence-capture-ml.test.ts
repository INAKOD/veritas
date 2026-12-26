import { describe, expect, it } from "vitest";
import {
  sealTrustedCaptureSession,
  verifyTrustedCaptureTimeline,
} from "@/core/capture";
import {
  detectUnknownPattern,
  evaluateRealityConsistency,
  runIndependentDisputeProtocol,
} from "@/core/evidence";
import {
  getActiveTrainedModel,
  predictWithMetaModel,
  verifyClaimAgainstSources,
} from "@/core/ml";

describe("Stress Suite 4A — Reality Consistency Engine (75 tests)", () => {
  const angleCases = Array.from({ length: 75 }, (_, i) => [
    i + 1,
    (i * 7) % 360,
    ((i * 7) + 60 + (i % 100)) % 360,
  ] as const);

  it.each(angleCases)(
    "REALITY-%i: catches physical lighting conflict (%i deg vs %i deg)",
    (idx, degA, degB) => {
      const res = evaluateRealityConsistency([
        {
          id: `A_${idx}`,
          type: "photo",
          timestampIso: "2026-12-26T12:00:00Z",
          lightingAzimuthDeg: degA,
        },
        {
          id: `B_${idx}`,
          type: "photo",
          timestampIso: "2026-12-26T12:05:00Z",
          lightingAzimuthDeg: degB,
        },
      ]);
      expect(res.consistent).toBe(false);
      expect(res.contradictions.some((c) => c.subsystem === "PHYSICAL")).toBe(true);
    }
  );
});

describe("Stress Suite 4B — Trusted Capture Segment Integrity Permutations (75 tests)", () => {
  const capCases = Array.from({ length: 75 }, (_, i) => [
    i + 1,
    (i % 6) + 3, // 3..8 segments
    i % 3, // 0=intact, 1=modified, 2=missing
  ] as const);

  it.each(capCases)(
    "CAP-%i: verifies %i-segment chain under scenario %i",
    (idx, segCount, mode) => {
      const segs = Array.from({ length: segCount }, (_, s) => ({
        index: s + 1,
        durationMs: 4000,
        timestampIso: `2026-12-26T02:00:${String(s * 4).padStart(2, "0")}Z`,
        content: `STREAM_${idx}_SEG_${s + 1}`,
      }));

      const manifest = sealTrustedCaptureSession({
        deviceModel: `Device_${idx}`,
        deviceOs: "Android 15",
        attestationLevel: idx % 2 === 0 ? "HARDWARE_BACKED_KEY" : "SOFTWARE_ATTESTATION",
        segments: segs,
      });

      if (mode === 0) {
        const rep = verifyTrustedCaptureTimeline(
          manifest,
          segs.map((s) => ({ index: s.index, content: s.content }))
        );
        expect(rep.overallVerdict).toBe("INTACT");
        expect(rep.validSegments).toBe(segCount);
      } else if (mode === 1) {
        const targetIdx = (idx % segCount) + 1;
        const rep = verifyTrustedCaptureTimeline(
          manifest,
          segs.map((s) => ({
            index: s.index,
            content: s.index === targetIdx ? "ALTERED_FRAME" : s.content,
          }))
        );
        expect(rep.overallVerdict).toBe("PARTIALLY_TAMPERED");
        expect(rep.modifiedSegments).toBe(1);
      } else {
        const rep = verifyTrustedCaptureTimeline(
          manifest,
          segs.slice(0, segCount - 1).map((s) => ({ index: s.index, content: s.content }))
        );
        expect(rep.overallVerdict).toBe("PARTIALLY_TAMPERED");
        expect(rep.missingSegments).toBe(1);
      }
    }
  );
});

describe("Stress Suite 4C — Meta-Model, Unknown OOD & Independent Dispute (50 tests)", () => {
  const mlCases = Array.from({ length: 50 }, (_, i) => [
    i + 1,
    i % 2 === 0,
  ] as const);

  it.each(mlCases)(
    "ML-OOD-DISP-%i: clean=%s consistency across Meta-Model, OOD & Dispute",
    (idx, isClean) => {
      const f = isClean
        ? {
            cryptoValid: 1,
            fftAnomaly: 0.02 + (idx % 5) * 0.01,
            elaTamper: 0.03,
            textAiLikelihood: 0.1 + (idx % 4) * 0.02,
            benfordAnomaly: 0.05,
            spoofRisk: 0.0,
          }
        : {
            cryptoValid: 0,
            fftAnomaly: 0.8 + (idx % 5) * 0.03,
            elaTamper: 0.85,
            textAiLikelihood: 0.85,
            benfordAnomaly: 0.82,
            spoofRisk: 0.78,
          };

      const pred = predictWithMetaModel(getActiveTrainedModel(), f);
      const ood = detectUnknownPattern(f);
      const disp = runIndependentDisputeProtocol(f);

      expect(pred.predictedClass).toBe(isClean ? "AUTHENTIC" : "FORGED_OR_AI");
      expect(ood.isOutOfDistribution).toBe(false);
      expect(disp.consensus).toBe(
        isClean ? "UNANIMOUS_AUTHENTIC" : "UNANIMOUS_SUSPICIOUS"
      );
    }
  );
});

describe("Stress Suite 4D — Claim NLI Fact Coherence (50 tests)", () => {
  const claimCases = Array.from({ length: 50 }, (_, i) => [
    i + 1,
    (i + 1) * 250,
    (i + 1) * 250 + 999,
  ] as const);

  it.each(claimCases)(
    "CLAIM-%i: supports exact amount %i and contradicts altered amount %i",
    (idx, trueVal, fakeVal) => {
      const src = `Le rapport officiel #${idx} indique un budget validé de ${trueVal} euros.`;
      const ok = verifyClaimAgainstSources(
        `Le rapport officiel #${idx} indique un budget validé de ${trueVal} euros.`,
        [src]
      );
      const bad = verifyClaimAgainstSources(
        `Le rapport officiel #${idx} indique un budget validé de ${fakeVal} euros.`,
        [src]
      );
      expect(ok.verdict).toBe("SUPPORTED");
      expect(bad.verdict).toBe("CONTRADICTED");
    }
  );
});
