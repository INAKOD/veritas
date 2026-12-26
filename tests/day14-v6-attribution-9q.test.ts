import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  compareMultiFileSources,
  computeSeparatedProbabilities,
  fingerprintAudio,
  fingerprintCode,
  fingerprintImage,
  fingerprintText,
  fingerprintVideo,
  runNineQuestionInvestigation,
} from "@/core/attribution";
import { createVeritasCertificate } from "@/core/crypto";
import { POST as attributionPost } from "@/app/api/v1/analyze/attribution/route";
import { GET as healthGet } from "@/app/api/v1/health/route";
import { GET as openApiGet } from "@/app/api/v1/openapi.json/route";

function makePost(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeSmooth(size = 16): number[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => Math.round(((x + y) / (2 * size)) * 200 + 20))
  );
}

function makeCenterFaceSwap(size = 32): number[][] {
  const mat = makeSmooth(size);
  for (let y = 10; y < 22; y++) {
    for (let x = 10; x < 22; x++) {
      mat[y][x] = (x + y) % 2 === 0 ? 250 : 5;
    }
  }
  return mat;
}

describe("Veritas v6.0 — Strict Probabilistic Separation & INDETERMINATE Guard", () => {
  it("201. separates AI Generation Likelihood, AI Assisted Likelihood, and AI Content Ratio", () => {
    const res = computeSeparatedProbabilities({
      aiGenerationLikelihood: 82,
      aiAssistedLikelihood: 64,
      rawFamilyScores: { GPT: 0.85, Claude: 0.1, Gemini: 0.05 },
    });
    expect(res.aiGenerationLikelihood).toBe(82);
    expect(res.aiAssistedLikelihood).toBe(64);
    expect(res.aiContentRatioPercent).toBeGreaterThan(0);
    expect(res.conditionalAttribution.isIndeterminate).toBe(false);
    expect(res.conditionalAttribution.topFamily).toBe("GPT");
  });

  it("202. forces INDETERMINATE when AI generation likelihood is too weak (< 35%)", () => {
    const res = computeSeparatedProbabilities({
      aiGenerationLikelihood: 15,
      aiAssistedLikelihood: 20,
      rawFamilyScores: { GPT: 0.9, Claude: 0.05, Gemini: 0.05 },
    });
    expect(res.conditionalAttribution.isIndeterminate).toBe(true);
    expect(res.conditionalAttribution.topFamily).toBe("INDETERMINATE");
  });

  it("203. forces INDETERMINATE when top-2 model families are ambiguous (margin < 0.08)", () => {
    const res = computeSeparatedProbabilities({
      aiGenerationLikelihood: 85,
      aiAssistedLikelihood: 70,
      rawFamilyScores: { GPT: 0.45, Claude: 0.43, Gemini: 0.12 },
    });
    expect(res.conditionalAttribution.isIndeterminate).toBe(true);
    expect(res.conditionalAttribution.topFamily).toBe("INDETERMINATE");
  });

  it("204. conditional family probabilities sum to ~1.0 when raw scores are positive", () => {
    const res = computeSeparatedProbabilities({
      aiGenerationLikelihood: 75,
      aiAssistedLikelihood: 60,
      rawFamilyScores: { GPT: 2, Claude: 1, Gemini: 1, LLaMA: 0.5, Mistral: 0.5 },
    });
    const sum = Object.values(
      res.conditionalAttribution.conditionalProbabilities
    ).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1.0, 3);
  });
});

describe("Veritas v6.0 — 5-Modality Fingerprinting (Text, Image/FaceSwap, Video, Audio, Code)", () => {
  it("205. Text: supports GPT, Claude, Gemini, LLaMA, Mistral families", () => {
    const res = fingerprintText(
      "En conclusion, il est important de noter que le système analyse les données avec une grande précision. Par conséquent, le module vérifie les métadonnées avec une grande rigueur. En conclusion, il est important de noter que le moteur fonctionne."
    );
    expect(res.modality).toBe("text");
    expect(
      Object.keys(res.probabilities.conditionalAttribution.conditionalProbabilities)
    ).toEqual(["GPT", "Claude", "Gemini", "LLaMA", "Mistral"]);
  });

  it("206. Text: returns INDETERMINATE family on varied human prose", () => {
    const res = fingerprintText(
      "Incroyable ! Hier soir, j'ai testé trois factures froissées sous une lampe jaune. Zéro souci ! Vraiment rassurant."
    );
    expect(res.probabilities.conditionalAttribution.topFamily).toBe("INDETERMINATE");
  });

  it("207. Image: detects center-vs-border face-swap discontinuity and Stable Diffusion metadata", () => {
    const sdPng = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.from("tEXtparameters: Steps: 30, Sampler: Euler, Negative prompt: blurry, ComfyUI", "latin1"),
    ]);
    const res = fingerprintImage(makeCenterFaceSwap(32), sdPng);
    expect(res.deepfakeMetrics?.faceSwapSuspected).toBe(true);
    expect(res.probabilities.conditionalAttribution.topFamily).toBe("Stable Diffusion");
  });

  it("208. Image: supports Midjourney, DALL-E, Stable Diffusion, Flux families", () => {
    const res = fingerprintImage(makeSmooth(16));
    expect(
      Object.keys(res.probabilities.conditionalAttribution.conditionalProbabilities)
    ).toEqual(["Midjourney", "DALL-E", "Stable Diffusion", "Flux"]);
  });

  it("209. Video: detects temporal inconsistency spikes across frames", () => {
    const f1 = makeSmooth(16);
    const f2 = f1.map((r) => r.map((v) => 255 - v)); // abrupt temporal jump
    const f3 = makeSmooth(16);
    const res = fingerprintVideo([f1, f2, f3]);
    expect(res.videoMetrics?.frameCount).toBe(3);
    expect(res.videoMetrics?.interFrameAnomalySpikes).toBeGreaterThan(0);
    expect(res.videoMetrics?.motionInconsistencyScore).toBeGreaterThan(30);
  });

  it("210. Video: reports high temporal coherence on smooth steady video frames", () => {
    const f1 = makeSmooth(16);
    const f2 = f1.map((r) => r.map((v) => Math.min(255, v + 1)));
    const f3 = f1.map((r) => r.map((v) => Math.min(255, v + 2)));
    const res = fingerprintVideo([f1, f2, f3]);
    expect(res.videoMetrics?.temporalCoherenceScore).toBeGreaterThanOrEqual(80);
  });

  it("211. Video: throws when fewer than 2 frames are provided", () => {
    expect(() => fingerprintVideo([makeSmooth(16)])).toThrow();
  });

  it("212. Audio: flags high voice-clone index on pure low-freq vocoder cutoff signal", () => {
    const pureLowFreq = Array.from({ length: 128 }, (_, i) =>
      Math.sin((2 * Math.PI * 2 * i) / 128)
    );
    const res = fingerprintAudio(pureLowFreq);
    expect(res.audioMetrics?.highFreqRolloffRatio).toBeLessThan(0.02);
    expect(res.audioMetrics?.voiceCloneIndex).toBeGreaterThanOrEqual(60);
    expect(
      Object.keys(res.probabilities.conditionalAttribution.conditionalProbabilities)
    ).toEqual(["ElevenLabs", "Whisper", "Suno"]);
  });

  it("213. Audio: throws when fewer than 16 samples are provided", () => {
    expect(() => fingerprintAudio([0.1, 0.2, 0.3])).toThrow();
  });

  it("214. Code: detects high AI-assistance cues (JSDoc + numbered step comments)", () => {
    const code = `/**\n * @param a number\n * @returns number\n */\n// 1. Validate\n// 2. Compute\n// 3. Return\nexport function run(a: number) { return a + 1; }`;
    const res = fingerprintCode(code);
    expect(res.probabilities.aiAssistedLikelihood).toBeGreaterThanOrEqual(65);
    expect(
      Object.keys(res.probabilities.conditionalAttribution.conditionalProbabilities)
    ).toEqual(["Copilot", "Claude", "GPT"]);
  });

  it("215. Cross-file source correlation detects near-duplicate images from same source (Q7)", () => {
    const a = makeSmooth(32);
    const b = a.map((r) => r.map((v) => Math.min(255, v + 15)));
    const corr = compareMultiFileSources([
      { name: "scan1.png", pixelMatrix: a },
      { name: "scan2.png", pixelMatrix: b },
    ]);
    expect(corr.sameSourceLikely).toBe(true);
    expect(corr.averageSimilarityPercent).toBeGreaterThanOrEqual(85);
  });
});

describe("Veritas v6.0 — 9-Question Forensic Investigator & API", () => {
  it("216. answers all 9 forensic questions (Q1..Q9) explicitly for text + certificate", () => {
    const text = "Rapport authentique certifié par Veritas.";
    const cert = createVeritasCertificate({
      title: "Rapport.txt",
      author: "INAKOD",
      aiInvolvement: "none",
      content: text,
    });
    const report = runNineQuestionInvestigation({
      modality: "text",
      text,
      certificate: cert,
    });
    expect(report.questions).toHaveLength(9);
    expect(report.questions.map((q) => q.id)).toEqual([
      "Q1", "Q2", "Q3", "Q4", "Q5", "Q6", "Q7", "Q8", "Q9",
    ]);
    expect(report.questions[7].answer).toBe("YES"); // Q8 crypto proof valid
    expect(report.questions[8].answer).toBe("YES"); // Q9 explainable
  });

  it("217. Q3 & Q8 report tampering when certified text was altered post-acquisition", () => {
    const cert = createVeritasCertificate({
      title: "Contrat.txt",
      author: "INAKOD",
      aiInvolvement: "none",
      content: "Montant : 1000 EUR",
    });
    const report = runNineQuestionInvestigation({
      modality: "text",
      text: "Montant : 9000 EUR",
      certificate: cert,
    });
    expect(report.questions[2].answer).toBe("YES"); // Q3 modified
    expect(report.questions[7].answer).toBe("NO"); // Q8 crypto broken
  });

  it("218. POST /api/v1/analyze/attribution works for text modality", async () => {
    const res = await attributionPost(
      makePost("http://localhost/api/v1/analyze/attribution", {
        modality: "text",
        text: "En conclusion, il est important de noter que le système fonctionne avec rigueur. Par conséquent, les résultats sont fiables.",
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("investigated");
    expect(json.questions).toHaveLength(9);
  });

  it("219. POST /api/v1/analyze/attribution works for video modality", async () => {
    const res = await attributionPost(
      makePost("http://localhost/api/v1/analyze/attribution", {
        modality: "video",
        videoFrames: [makeSmooth(8), makeSmooth(8)],
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.fingerprint.videoMetrics.frameCount).toBe(2);
  });

  it("220. POST /api/v1/analyze/attribution works for audio modality", async () => {
    const samples = Array.from({ length: 64 }, (_, i) => Math.sin(i / 4));
    const res = await attributionPost(
      makePost("http://localhost/api/v1/analyze/attribution", {
        modality: "audio",
        audioSamples: samples,
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.fingerprint.audioMetrics.sampleCount).toBe(64);
  });

  it("221. POST /api/v1/analyze/attribution works for code modality", async () => {
    const res = await attributionPost(
      makePost("http://localhost/api/v1/analyze/attribution", {
        modality: "code",
        code: "// 1. Init\nexport const ok = true;",
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.fingerprint.modality).toBe("code");
  });

  it("222. POST /api/v1/analyze/attribution supports multi-file source correlation (Q7)", async () => {
    const a = makeSmooth(16);
    const res = await attributionPost(
      makePost("http://localhost/api/v1/analyze/attribution", {
        modality: "image",
        pixelMatrix: a,
        comparisonFiles: [
          { name: "f1.png", pixelMatrix: a },
          { name: "f2.png", pixelMatrix: a },
        ],
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.multiFileCorrelation.sameSourceLikely).toBe(true);
    expect(json.questions[6].answer).toBe("LIKELY");
  });

  it("223. POST /api/v1/analyze/attribution rejects missing modality payload with 400", async () => {
    const res = await attributionPost(
      makePost("http://localhost/api/v1/analyze/attribution", {
        modality: "text",
      })
    );
    expect(res.status).toBe(400);
  });

  it("224. GET /api/v1/health reports >= 17 active endpoints", async () => {
    const res = await healthGet();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(json.endpointCount).toBeGreaterThanOrEqual(17);
  });

  it("225. OpenAPI 3.1 spec documents >= 17 endpoints including /api/v1/analyze/attribution", async () => {
    const spec = await (await openApiGet()).json();
    expect(spec.info.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(spec.paths["/api/v1/analyze/attribution"]).toBeDefined();
    expect(Object.keys(spec.paths).length).toBeGreaterThanOrEqual(17);
  });
});
