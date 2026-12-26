import { describe, expect, it } from "vitest";
import {
  createVeritasCertificate,
  generateEd25519KeyPair,
  verifyVeritasCertificate,
} from "@/core/crypto";
import {
  compareContentLineage,
  generate5UnrelatedDistractors,
  makeReferencePhotoMatrix,
} from "@/core/continuity";
import {
  detectUnknownPattern,
  evaluateRealityConsistency,
  runIndependentDisputeProtocol,
} from "@/core/evidence";

const TRIALS_PER_PILLAR = 2600; // 4 x 2,600 = 10,400 real executions (> 10,000)

describe("Veritas 10,400-Execution Stress Validation (4 Core Evidence Intelligence Pillars)", () => {
  it("Pillar 1 — PROVE: 2,600 cryptographic Ed25519/SHA-256 proof & tamper trials", () => {
    const keyA = generateEd25519KeyPair();
    const keyB = generateEd25519KeyPair();
    const start = Date.now();
    let passed = 0;

    for (let i = 0; i < TRIALS_PER_PILLAR; i++) {
      const content = `Veritas-Proof-Trial-${i}-Amount-${(i + 1) * 31}EUR`;
      const cert = createVeritasCertificate({
        title: `Trial_${i}.txt`,
        author: "INAKOD",
        aiInvolvement: i % 2 === 0 ? "none" : "assisted",
        content,
        keyPair: keyA,
      });

      const mode = i % 4;
      if (mode === 0) {
        // Authentic
        const r = verifyVeritasCertificate(cert, {
          content,
          expectedPublicKeyPem: keyA.publicKeyPem,
        });
        if (r.valid && r.verdict === "AUTHENTIC") passed++;
      } else if (mode === 1) {
        // 1-char content tamper
        const r = verifyVeritasCertificate(cert, {
          content: `${content}!`,
          expectedPublicKeyPem: keyA.publicKeyPem,
        });
        if (!r.valid && r.verdict === "TAMPERED") passed++;
      } else if (mode === 2) {
        // Forged metadata claim
        const forged = structuredClone(cert);
        forged.payload.author = "Impostor";
        const r = verifyVeritasCertificate(forged);
        if (!r.valid && r.verdict === "INVALID_SIGNATURE") passed++;
      } else {
        // Wrong public key
        const r = verifyVeritasCertificate(cert, {
          content,
          expectedPublicKeyPem: keyB.publicKeyPem,
        });
        if (!r.valid && r.verdict === "INVALID_SIGNATURE") passed++;
      }
    }

    const ms = Date.now() - start;
    console.log(
      `[10K-BENCH] Pillar 1 (PROVE): ${passed}/${TRIALS_PER_PILLAR} passed in ${ms}ms`
    );
    expect(passed).toBe(TRIALS_PER_PILLAR);
  }, 30_000);

  it("Pillar 2 — RECONSTRUCT LINEAGE: 2,600 Continuity Engine trials (exact, transformed & distractors)", () => {
    const original = makeReferencePhotoMatrix(16);
    const distractors = generate5UnrelatedDistractors(16);
    const start = Date.now();
    let passed = 0;
    let falseMatches = 0;

    for (let i = 0; i < TRIALS_PER_PILLAR; i++) {
      const mode = i % 4;
      if (mode === 0) {
        // Exact copy -> must be VERIFIED_LINK
        const r = compareContentLineage(original, original);
        if (r.linkType === "VERIFIED_LINK") passed++;
      } else if (mode === 1) {
        // Brightness / contrast shift -> must be INFERRED_LINEAGE
        const shift = (i % 20) - 10 || 4;
        const variant = original.map((row) =>
          row.map((v) => Math.max(0, Math.min(255, v + shift)))
        );
        const r = compareContentLineage(original, variant);
        if (r.linkType === "INFERRED_LINEAGE") passed++;
      } else if (mode === 2) {
        // Noise + quantization -> must be INFERRED_LINEAGE
        const variant = original.map((row, y) =>
          row.map((v, x) => {
            const n = (((x * 17 + y * 29 + i) % 9) - 4);
            return Math.max(0, Math.min(255, Math.round((v + n) / 8) * 8));
          })
        );
        const r = compareContentLineage(original, variant);
        if (r.linkType === "INFERRED_LINEAGE" || r.linkType === "VERIFIED_LINK") {
          passed++;
        }
      } else {
        // Unrelated distractor -> must be UNRELATED (0 false matches)
        const dist = distractors[i % distractors.length];
        const r = compareContentLineage(original, dist.matrix);
        if (r.linkType === "UNRELATED") passed++;
        else falseMatches++;
      }
    }

    const ms = Date.now() - start;
    console.log(
      `[10K-BENCH] Pillar 2 (LINEAGE): ${passed}/${TRIALS_PER_PILLAR} passed (False Matches: ${falseMatches}) in ${ms}ms`
    );
    expect(falseMatches).toBe(0);
    expect(passed).toBe(TRIALS_PER_PILLAR);
  }, 30_000);

  it("Pillar 3 — CONFRONT CONTRADICTIONS: 2,600 Reality Consistency Engine trials", () => {
    const start = Date.now();
    let passed = 0;

    for (let i = 0; i < TRIALS_PER_PILLAR; i++) {
      const mode = i % 5;
      if (mode === 0) {
        // Consistent evidence
        const r = evaluateRealityConsistency([
          {
            id: `P_${i}`,
            type: "photo",
            timestampIso: "2026-12-26T10:00:00Z",
            location: { lat: 0.4162, lon: 9.4673 },
            lightingAzimuthDeg: 180,
            weather: "sunny",
            claimedDate: "2026-12-26",
          },
          {
            id: `V_${i}`,
            type: "video",
            timestampIso: "2026-12-26T10:05:00Z",
            location: { lat: 0.4165, lon: 9.4675 },
            lightingAzimuthDeg: 185,
            weather: "sunny",
            audioEvent: "speech",
            visualEvent: "speech",
          },
        ]);
        if (r.consistent && r.consistencyScore === 100) passed++;
      } else if (mode === 1) {
        // Spatial impossibility (Paris -> Libreville in 10 min)
        const r = evaluateRealityConsistency([
          { id: "A", type: "photo", timestampIso: "2026-12-26T10:00:00Z", location: { lat: 48.85, lon: 2.35 } },
          { id: "B", type: "photo", timestampIso: "2026-12-26T10:10:00Z", location: { lat: 0.41, lon: 9.46 } },
        ]);
        if (!r.consistent && r.contradictions.some((c) => c.subsystem === "SPATIAL")) passed++;
      } else if (mode === 2) {
        // Physical lighting conflict
        const degA = (i * 11) % 360;
        const degB = (degA + 90 + (i % 60)) % 360;
        const r = evaluateRealityConsistency([
          { id: "A", type: "photo", timestampIso: "2026-12-26T10:00:00Z", lightingAzimuthDeg: degA },
          { id: "B", type: "photo", timestampIso: "2026-12-26T10:05:00Z", lightingAzimuthDeg: degB },
        ]);
        if (!r.consistent && r.contradictions.some((c) => c.subsystem === "PHYSICAL")) passed++;
      } else if (mode === 3) {
        // Audio-Visual mismatch
        const r = evaluateRealityConsistency([
          { id: "V", type: "video", audioEvent: `siren_${i}`, visualEvent: "quiet_park" },
        ]);
        if (!r.consistent && r.contradictions.some((c) => c.subsystem === "AUDIO_VISUAL")) passed++;
      } else {
        // Weather + Documentary contradiction
        const r = evaluateRealityConsistency([
          { id: "A", type: "photo", timestampIso: "2026-12-26T10:00:00Z", weather: "sunny", claimedDate: "2025-01-01" },
          { id: "B", type: "video", timestampIso: "2026-12-26T10:08:00Z", weather: "rainy" },
        ]);
        if (!r.consistent && r.contradictions.length >= 2) passed++;
      }
    }

    const ms = Date.now() - start;
    console.log(
      `[10K-BENCH] Pillar 3 (CONTRADICTIONS): ${passed}/${TRIALS_PER_PILLAR} passed in ${ms}ms`
    );
    expect(passed).toBe(TRIALS_PER_PILLAR);
  }, 30_000);

  it("Pillar 4 — CONTEST OWN VERDICTS: 2,600 Independent Dispute Protocol & OOD trials", () => {
    const start = Date.now();
    let passed = 0;

    for (let i = 0; i < TRIALS_PER_PILLAR; i++) {
      const mode = i % 4;
      if (mode === 0) {
        // Unanimous authentic
        const d = runIndependentDisputeProtocol({
          cryptoValid: 1,
          fftAnomaly: 0.03 + (i % 5) * 0.01,
          elaTamper: 0.04,
          textAiLikelihood: 0.12,
          benfordAnomaly: 0.05,
          spoofRisk: 0.01,
        });
        if (d.consensus === "UNANIMOUS_AUTHENTIC" && !d.disagreementDetected) passed++;
      } else if (mode === 1) {
        // Unanimous suspicious
        const d = runIndependentDisputeProtocol({
          cryptoValid: 0,
          fftAnomaly: 0.8 + (i % 4) * 0.04,
          elaTamper: 0.85,
          textAiLikelihood: 0.85,
          benfordAnomaly: 0.82,
          spoofRisk: 0.8,
        });
        if (d.consensus === "UNANIMOUS_SUSPICIOUS" && !d.disagreementDetected) passed++;
      } else if (mode === 2) {
        // Explicit disagreement (valid crypto vs high forensic anomaly)
        const d = runIndependentDisputeProtocol({
          cryptoValid: 1,
          fftAnomaly: 0.92,
          elaTamper: 0.9,
          textAiLikelihood: 0.88,
          benfordAnomaly: 0.92,
          spoofRisk: 0.88,
        });
        if (d.consensus === "DISAGREEMENT_FLAGGED" && d.disagreementDetected) passed++;
      } else {
        // Out-of-Distribution unknown novelty discovery
        const ood = detectUnknownPattern({
          cryptoValid: 1,
          fftAnomaly: 0.96,
          elaTamper: 0.94,
          textAiLikelihood: 0.02,
          benfordAnomaly: 0.96,
          spoofRisk: 0.95,
        });
        if (ood.isOutOfDistribution && ood.nearestKnownCluster === "UNKNOWN_NOVELTY") {
          passed++;
        }
      }
    }

    const ms = Date.now() - start;
    console.log(
      `[10K-BENCH] Pillar 4 (DISPUTE & OOD): ${passed}/${TRIALS_PER_PILLAR} passed in ${ms}ms`
    );
    expect(passed).toBe(TRIALS_PER_PILLAR);
  }, 30_000);
});
