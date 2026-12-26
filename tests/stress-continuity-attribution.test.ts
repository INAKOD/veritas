import { describe, expect, it } from "vitest";
import {
  computeSeparatedProbabilities,
  fingerprintAudio,
  fingerprintCode,
  fingerprintText,
  fingerprintVideo,
} from "@/core/attribution";
import {
  compareContentLineage,
  makeReferencePhotoMatrix,
} from "@/core/continuity";
import { analyzeFrameQuality, analyzeLiveFrame } from "@/core/vision";

const refPhoto = makeReferencePhotoMatrix(32);

describe("Stress Suite 3A — Continuity Engine Multi-Perturbation Matrix (100 tests)", () => {
  const contCases = Array.from({ length: 100 }, (_, i) => [
    i + 1,
    (i % 20) - 10, // brightness shift -10..+9
    (i % 6) + 2, // noise amplitude 2..7
  ] as const);

  it.each(contCases)(
    "CONT-%i: recovers INFERRED_LINEAGE under shift=%i and noise=%i",
    (idx, shift, noiseAmp) => {
      const mutated = refPhoto.map((row, y) =>
        row.map((v, x) => {
          const n = (((x * 19 + y * 31 + idx) % 11) - 5) / 5;
          return Math.max(0, Math.min(255, Math.round(v + shift + n * noiseAmp)));
        })
      );
      const cmp = compareContentLineage(refPhoto, mutated);
      expect(["VERIFIED_LINK", "INFERRED_LINEAGE"]).toContain(cmp.linkType);
      expect(cmp.continuityScore).toBeGreaterThanOrEqual(72);
    }
  );
});

describe("Stress Suite 3B — Separated Conditional Probabilities & 5 Modalities (100 tests)", () => {
  const probCases = Array.from({ length: 60 }, (_, i) => [
    i + 1,
    (i * 17) % 101,
    (i * 13) % 101,
  ] as const);

  it.each(probCases)(
    "PROB-%i: enforces INDETERMINATE guard & [0,100] bounds (gen=%i, assist=%i)",
    (_idx, gen, assist) => {
      const res = computeSeparatedProbabilities({
        aiGenerationLikelihood: gen,
        aiAssistedLikelihood: assist,
        rawFamilyScores: { GPT: 0.7, Claude: 0.2, Gemini: 0.1 },
      });
      expect(res.aiGenerationLikelihood).toBe(gen);
      expect(res.aiAssistedLikelihood).toBe(assist);
      if (gen < 35 && assist < 45) {
        expect(res.conditionalAttribution.topFamily).toBe("INDETERMINATE");
      } else {
        expect(res.conditionalAttribution.topFamily).toBe("GPT");
      }
    }
  );

  const modalityCases = Array.from({ length: 40 }, (_, i) => [
    i + 1,
    i % 4,
  ] as const);

  it.each(modalityCases)(
    "MOD-%i: multimodal fingerprinting invariants (type %i)",
    (idx, mode) => {
      if (mode === 0) {
        const res = fingerprintText(
          `En conclusion, il est important de noter que le test #${idx} valide le système.`
        );
        expect(res.modality).toBe("text");
      } else if (mode === 1) {
        const res = fingerprintCode(
          `// 1. Step ${idx}\nexport const v${idx} = ${idx};`
        );
        expect(res.modality).toBe("code");
      } else if (mode === 2) {
        const samples = Array.from({ length: 64 }, (_, k) =>
          Math.sin(((k + idx) * Math.PI) / 16)
        );
        const res = fingerprintAudio(samples);
        expect(res.audioMetrics?.sampleCount).toBe(64);
      } else {
        const f1 = Array.from({ length: 8 }, (_, y) =>
          Array.from({ length: 8 }, (_, x) => (x * 20 + y * 10 + idx) % 255)
        );
        const res = fingerprintVideo([f1, f1]);
        expect(res.videoMetrics?.frameCount).toBe(2);
      }
    }
  );
});

describe("Stress Suite 3C — Live Vision & Optical Anti-Spoofing (100 tests)", () => {
  const visionCases = Array.from({ length: 100 }, (_, i) => [
    i + 1,
    i % 3,
  ] as const);

  it.each(visionCases)(
    "VIS-%i: live optical quality & anti-spoofing mode %i",
    (idx, mode) => {
      if (mode === 0) {
        // Blurry uniform frame
        const blur = Array.from({ length: 16 }, () =>
          Array(16).fill(110 + (idx % 30))
        );
        const q = analyzeFrameQuality(blur);
        expect(q.isBlurry).toBe(true);
      } else if (mode === 1) {
        // Overexposed glare frame
        const glare = Array.from({ length: 16 }, () => Array(16).fill(250));
        const q = analyzeFrameQuality(glare);
        expect(q.glareSuspected).toBe(true);
        expect(q.exposureStatus).toBe("OVEREXPOSED");
      } else {
        // Screen Moiré spoof
        const moire = Array.from({ length: 32 }, (_, y) =>
          Array.from({ length: 32 }, (_, x) =>
            Math.round(
              130 +
                88 *
                  Math.sin((2 * Math.PI * x) / 4) *
                  Math.cos((2 * Math.PI * y) / 4)
            )
          )
        );
        const res = analyzeLiveFrame(moire);
        expect(res.verdict).toBe("SCREEN_SPOOF_SUSPECTED");
      }
    }
  );
});
