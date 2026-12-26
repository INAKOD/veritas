import {
  analyzeBinaryMetadata,
  analyzeElaResidual,
  analyzeFft2D,
  analyzeTextForensics,
  computeDHash,
  fft1d,
  perceptualSimilarity,
} from "@/core/forensics";
import {
  computeSeparatedProbabilities,
  type SeparatedAiProbabilities,
} from "./probability";

export type AttributionModality = "text" | "image" | "video" | "audio" | "code";

export interface ModalityFingerprintResult {
  modality: AttributionModality;
  probabilities: SeparatedAiProbabilities;
  signals: string[];
  deepfakeMetrics?: {
    faceSwapSuspected: boolean;
    boundaryDiscontinuityScore: number; // 0..100
    pixelCorrelationScore: number; // 0..1
    resizingArtifactSuspected: boolean;
  };
  videoMetrics?: {
    frameCount: number;
    temporalCoherenceScore: number; // 0..100
    interFrameAnomalySpikes: number;
    motionInconsistencyScore: number; // 0..100
  };
  audioMetrics?: {
    sampleCount: number;
    spectralFlatness: number; // 0..1
    highFreqRolloffRatio: number; // 0..1
    prosodicVariance: number;
    voiceCloneIndex: number; // 0..100
  };
}

/**
 * 1. TEXT FINGERPRINTING (GPT, Claude, Gemini, LLaMA, Mistral, INDETERMINATE)
 */
export function fingerprintText(text: string): ModalityFingerprintResult {
  const stats = analyzeTextForensics(text);
  const lower = text.toLowerCase();
  const signals = [...stats.signals];

  const scores: Record<string, number> = {
    GPT: 0.1,
    Claude: 0.1,
    Gemini: 0.1,
    LLaMA: 0.1,
    Mistral: 0.1,
  };

  // Stylometric & discourse-marker cues (explicitly probabilistic)
  if (/en conclusion|il est important de noter|delve|crucial|tapestry|par conséquent/i.test(lower)) {
    scores.GPT += 0.55;
    signals.push("Marqueurs discursifs fréquents sur la famille GPT détectés.");
  }
  if (/nuanc|toutefois|cependant|il convient de souligner|here's a breakdown|let's break/i.test(lower)) {
    scores.Claude += 0.52;
    signals.push("Structure analytique nuancée proche de la famille Claude.");
  }
  if (/voici une synthèse|en résumé|étapes clés|here is a summary|key takeaways/i.test(lower)) {
    scores.Gemini += 0.52;
    signals.push("Mise en forme structurée par points proche de la famille Gemini.");
  }
  if (/as an ai|en tant qu'ia|language model|modèle de langage/i.test(lower)) {
    scores.LLaMA += 0.48;
    signals.push("Formulation explicite de modèle open-weight / LLaMA détectée.");
  }
  if (/cependant il faut noter|en effet,|ainsi,|par ailleurs,/i.test(lower) && stats.typeTokenRatio > 0.5) {
    scores.Mistral += 0.45;
    signals.push("Style francophone synthétique dense proche de la famille Mistral.");
  }

  const aiGen = stats.aiLikelihoodScore;
  const aiAssist = Math.min(95, Math.round(aiGen * 0.65 + (stats.repetitionRate > 0.08 ? 20 : 10)));

  return {
    modality: "text",
    probabilities: computeSeparatedProbabilities({
      aiGenerationLikelihood: aiGen,
      aiAssistedLikelihood: aiAssist,
      rawFamilyScores: scores,
    }),
    signals,
  };
}

/**
 * 2. IMAGE & DEEPFAKE / FACE-SWAP FORENSICS (Midjourney, DALL-E, Stable Diffusion, Flux, INDETERMINATE)
 */
export function fingerprintImage(
  matrix: number[][],
  binaryBuffer?: Buffer
): ModalityFingerprintResult {
  const fft = analyzeFft2D(matrix);
  const ela = analyzeElaResidual(matrix, 4);
  const signals: string[] = [fft.interpretation, ela.interpretation];

  const scores: Record<string, number> = {
    Midjourney: 0.1,
    "DALL-E": 0.1,
    "Stable Diffusion": 0.1,
    Flux: 0.1,
  };

  // Neighbor pixel correlation (diffusion images often exhibit distinct local correlation)
  let sumProd = 0;
  let sumSq = 0;
  let count = 0;
  const h = matrix.length;
  const w = matrix[0]?.length ?? 0;
  let mean = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) mean += matrix[y][x];
  }
  mean /= Math.max(1, h * w);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w - 1; x++) {
      const a = matrix[y][x] - mean;
      const b = matrix[y][x + 1] - mean;
      sumProd += a * b;
      sumSq += a * a;
      count++;
    }
  }
  const pixelCorrelationScore = Number(
    Math.max(0, Math.min(1, sumSq > 1e-6 ? sumProd / sumSq : 0)).toFixed(4)
  );

  // Face-swap / splice boundary discontinuity: central vs peripheral ELA residual gap
  const rows = ela.heatmap.length;
  const cols = ela.heatmap[0]?.length ?? 0;
  let centerSum = 0;
  let centerN = 0;
  let borderSum = 0;
  let borderN = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isCenter =
        r >= Math.floor(rows * 0.25) &&
        r < Math.ceil(rows * 0.75) &&
        c >= Math.floor(cols * 0.25) &&
        c < Math.ceil(cols * 0.75);
      if (isCenter) {
        centerSum += ela.heatmap[r][c];
        centerN++;
      } else {
        borderSum += ela.heatmap[r][c];
        borderN++;
      }
    }
  }
  const centerMean = centerN > 0 ? centerSum / centerN : 0;
  const borderMean = borderN > 0 ? borderSum / borderN : 0;
  const boundaryDiscontinuityScore = Math.round(
    Math.min(100, Math.abs(centerMean - borderMean) * 140 + ela.tamperScore * 0.4)
  );
  const faceSwapSuspected =
    boundaryDiscontinuityScore >= 55 && ela.suspiciousBlockCount > 0;
  const resizingArtifactSuspected = fft.peakToMeanRatio > 10;

  if (faceSwapSuspected) {
    signals.push(
      `Discontinuité centre/périphérie élevée (${boundaryDiscontinuityScore}/100) : suspicion de face-swap ou d'inpainting localisé.`
    );
  }

  let metadataBoost = 0;
  if (binaryBuffer && binaryBuffer.length >= 4) {
    const meta = analyzeBinaryMetadata(binaryBuffer);
    signals.push(...meta.findings);
    const joined = meta.aiGeneratorSignatures.join(" ").toLowerCase();
    if (joined.includes("midjourney")) {
      scores.Midjourney += 0.9;
      metadataBoost = 40;
    }
    if (joined.includes("dall-e")) {
      scores["DALL-E"] += 0.9;
      metadataBoost = 40;
    }
    if (joined.includes("stable diffusion") || joined.includes("comfyui")) {
      scores["Stable Diffusion"] += 0.9;
      metadataBoost = 40;
    }
    if (binaryBuffer.toString("latin1").toLowerCase().includes("flux")) {
      scores.Flux += 0.9;
      metadataBoost = 40;
    }
  }

  const aiGen = Math.min(
    98,
    Math.round(
      fft.aiSpectralAnomalyScore * 0.45 +
        ela.tamperScore * 0.35 +
        metadataBoost
    )
  );
  const aiAssist = Math.min(
    98,
    Math.round(Math.max(ela.tamperScore, boundaryDiscontinuityScore) * 0.85)
  );

  return {
    modality: "image",
    probabilities: computeSeparatedProbabilities({
      aiGenerationLikelihood: aiGen,
      aiAssistedLikelihood: aiAssist,
      rawFamilyScores: scores,
    }),
    signals,
    deepfakeMetrics: {
      faceSwapSuspected,
      boundaryDiscontinuityScore,
      pixelCorrelationScore,
      resizingArtifactSuspected,
    },
  };
}

/**
 * 3. VIDEO TEMPORAL FORENSICS (Sora, Runway, Kling, INDETERMINATE)
 */
export function fingerprintVideo(frames: number[][][]): ModalityFingerprintResult {
  if (frames.length < 2) {
    throw new Error("Video forensics requires at least 2 consecutive frames.");
  }

  const diffs: number[] = [];
  for (let i = 1; i < frames.length; i++) {
    const prev = frames[i - 1];
    const curr = frames[i];
    const h = Math.min(prev.length, curr.length);
    const w = Math.min(prev[0]?.length ?? 0, curr[0]?.length ?? 0);
    let sumAbs = 0;
    let n = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        sumAbs += Math.abs(curr[y][x] - prev[y][x]);
        n++;
      }
    }
    diffs.push(n > 0 ? sumAbs / n : 0);
  }

  const meanDiff = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const variance =
    diffs.reduce((a, b) => a + (b - meanDiff) ** 2, 0) / diffs.length;
  const stdDiff = Math.sqrt(variance);

  let spikes = 0;
  for (const d of diffs) {
    if (stdDiff > 1 && Math.abs(d - meanDiff) / stdDiff > 1.8) spikes++;
    else if (d > 45) spikes++;
  }

  const motionInconsistencyScore = Math.round(
    Math.min(100, (stdDiff / Math.max(1, meanDiff)) * 55 + spikes * 25)
  );
  const temporalCoherenceScore = Math.max(0, 100 - motionInconsistencyScore);

  const signals: string[] = [];
  if (spikes > 0) {
    signals.push(
      `${spikes} saut(s) d'artefacts inter-images détecté(s) : incohérence temporelle typique d'une génération vidéo IA.`
    );
  } else {
    signals.push("Cohérence temporelle fluide entre images successives.");
  }

  const scores: Record<string, number> = {
    Sora: 0.1 + (motionInconsistencyScore > 50 ? 0.2 : 0),
    Runway: 0.1 + (spikes > 1 ? 0.2 : 0),
    Kling: 0.1 + (meanDiff > 25 ? 0.2 : 0),
  };

  return {
    modality: "video",
    probabilities: computeSeparatedProbabilities({
      aiGenerationLikelihood: motionInconsistencyScore,
      aiAssistedLikelihood: Math.round(motionInconsistencyScore * 0.75),
      rawFamilyScores: scores,
    }),
    signals,
    videoMetrics: {
      frameCount: frames.length,
      temporalCoherenceScore,
      interFrameAnomalySpikes: spikes,
      motionInconsistencyScore,
    },
  };
}

/**
 * 4. AUDIO & VOICE-CLONE FORENSICS (ElevenLabs, Whisper, Suno, INDETERMINATE)
 */
export function fingerprintAudio(samples: number[]): ModalityFingerprintResult {
  if (samples.length < 16) {
    throw new Error("Audio forensics requires at least 16 PCM samples.");
  }

  // Pad/truncate to power of 2 (max 256) for 1D FFT spectral analysis
  let n = 16;
  while (n * 2 <= Math.min(256, samples.length)) n <<= 1;
  const complex = samples.slice(0, n).map((re) => ({ re, im: 0 }));
  const spectrum = fft1d(complex);

  const half = n / 2;
  const mags: number[] = [];
  let lowEnergy = 0;
  let highEnergy = 0;
  for (let k = 1; k < half; k++) {
    const mag = Math.sqrt(spectrum[k].re ** 2 + spectrum[k].im ** 2) + 1e-9;
    mags.push(mag);
    if (k < half * 0.5) lowEnergy += mag * mag;
    else highEnergy += mag * mag;
  }

  // Spectral flatness = geometric_mean / arithmetic_mean
  const logSum = mags.reduce((a, m) => a + Math.log(m), 0);
  const geomMean = Math.exp(logSum / mags.length);
  const arithMean = mags.reduce((a, m) => a + m, 0) / mags.length;
  const spectralFlatness = Number(
    Math.min(1, geomMean / Math.max(1e-9, arithMean)).toFixed(4)
  );
  const highFreqRolloffRatio = Number(
    (highEnergy / Math.max(1e-9, lowEnergy + highEnergy)).toFixed(4)
  );

  // Prosodic energy variance across 4 windows
  const win = Math.floor(samples.length / 4);
  const energies: number[] = [];
  for (let w = 0; w < 4; w++) {
    let e = 0;
    for (let i = w * win; i < (w + 1) * win; i++) e += samples[i] * samples[i];
    energies.push(e / Math.max(1, win));
  }
  const eMean = energies.reduce((a, b) => a + b, 0) / 4;
  const prosodicVariance = Number(
    Math.sqrt(energies.reduce((a, e) => a + (e - eMean) ** 2, 0) / 4).toFixed(5)
  );

  // Neural vocoders often show abrupt high-freq cutoff or overly uniform prosody
  let cloneIndex = 15;
  const signals: string[] = [];
  if (highFreqRolloffRatio < 0.02) {
    cloneIndex += 45;
    signals.push(
      `Coupure haute fréquence marquée (${(highFreqRolloffRatio * 100).toFixed(2)}%) typique d'un vocodeur neural / clone vocal.`
    );
  }
  if (prosodicVariance < 0.01 && eMean > 0.01) {
    cloneIndex += 25;
    signals.push(
      "Faible variance prosodique : régularité énergétique atypique d'une synthèse vocale."
    );
  }
  if (signals.length === 0) {
    signals.push("Spectre audio et dynamique prosodique cohérents avec une voix naturelle.");
  }

  const voiceCloneIndex = Math.round(Math.min(100, Math.max(0, cloneIndex)));

  return {
    modality: "audio",
    probabilities: computeSeparatedProbabilities({
      aiGenerationLikelihood: voiceCloneIndex,
      aiAssistedLikelihood: Math.round(voiceCloneIndex * 0.7),
      rawFamilyScores: {
        ElevenLabs: 0.1 + (highFreqRolloffRatio < 0.02 ? 0.3 : 0),
        Whisper: 0.1,
        Suno: 0.1 + (spectralFlatness > 0.6 ? 0.25 : 0),
      },
    }),
    signals,
    audioMetrics: {
      sampleCount: samples.length,
      spectralFlatness,
      highFreqRolloffRatio,
      prosodicVariance,
      voiceCloneIndex,
    },
  };
}

/**
 * 5. CODE FINGERPRINTING (Copilot, Claude, GPT, INDETERMINATE)
 */
export function fingerprintCode(code: string): ModalityFingerprintResult {
  const lines = code.split(/\r?\n/);
  const nonEmpty = lines.filter((l) => l.trim().length > 0);
  const commentLines = nonEmpty.filter((l) =>
    /^\s*(\/\/|\/\*|\*|#)/.test(l)
  );
  const commentRatio = commentLines.length / Math.max(1, nonEmpty.length);
  const hasJsDoc = /\/\*\*[\s\S]*?@param|@returns/m.test(code);
  const hasStepComments = /\/\/\s*\d+\.\s|\/\/\s*Step\s*\d/i.test(code);

  let aiScore = 20;
  const signals: string[] = [];
  const scores: Record<string, number> = {
    Copilot: 0.15,
    Claude: 0.15,
    GPT: 0.15,
  };

  if (commentRatio > 0.22) {
    aiScore += 25;
    signals.push(
      `Densité de commentaires élevée (${(commentRatio * 100).toFixed(1)}%) typique d'un code assisté/généré par IA.`
    );
  }
  if (hasJsDoc) {
    aiScore += 18;
    scores.Claude += 0.35;
    signals.push("Blocs JSDoc systématiques détectés.");
  }
  if (hasStepComments) {
    aiScore += 22;
    scores.GPT += 0.45;
    signals.push("Commentaires numérotés séquentiels (// 1., // 2.) fréquents sur GPT/Copilot.");
  }
  if (signals.length === 0) {
    signals.push("Style de code naturel sans motif boilerplate IA marqué.");
  }

  return {
    modality: "code",
    probabilities: computeSeparatedProbabilities({
      aiGenerationLikelihood: Math.min(95, aiScore),
      aiAssistedLikelihood: Math.min(98, aiScore + 12),
      rawFamilyScores: scores,
    }),
    signals,
  };
}

/**
 * 6. CROSS-FILE SOURCE CORRELATION (Answers Q7: "Do multiple files come from the same source?")
 */
export function compareMultiFileSources(
  items: Array<{ name: string; pixelMatrix?: number[][]; text?: string }>
): {
  sameSourceLikely: boolean;
  averageSimilarityPercent: number;
  pairComparisons: Array<{ a: string; b: string; similarityPercent: number; method: string }>;
} {
  if (items.length < 2) {
    return {
      sameSourceLikely: false,
      averageSimilarityPercent: 0,
      pairComparisons: [],
    };
  }

  const pairs: Array<{ a: string; b: string; similarityPercent: number; method: string }> = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const A = items[i];
      const B = items[j];
      if (A.pixelMatrix && B.pixelMatrix) {
        const sim = perceptualSimilarity(
          computeDHash(A.pixelMatrix),
          computeDHash(B.pixelMatrix)
        );
        pairs.push({
          a: A.name,
          b: B.name,
          similarityPercent: sim.similarityPercent,
          method: "dHash-64bit",
        });
      } else if (A.text && B.text) {
        const sA = analyzeTextForensics(A.text);
        const sB = analyzeTextForensics(B.text);
        const diff =
          Math.abs(sA.charEntropy - sB.charEntropy) * 15 +
          Math.abs(sA.burstiness - sB.burstiness) * 40;
        const simPct = Number(Math.max(0, Math.min(100, 100 - diff)).toFixed(2));
        pairs.push({
          a: A.name,
          b: B.name,
          similarityPercent: simPct,
          method: "stylometric-profile",
        });
      }
    }
  }

  const avg =
    pairs.length > 0
      ? Number(
          (
            pairs.reduce((acc, p) => acc + p.similarityPercent, 0) /
            pairs.length
          ).toFixed(2)
        )
      : 0;

  return {
    sameSourceLikely: pairs.length > 0 && avg >= 78,
    averageSimilarityPercent: avg,
    pairComparisons: pairs,
  };
}
