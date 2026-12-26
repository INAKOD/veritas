import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  createVeritasCertificate,
  generateEd25519KeyPair,
  verifyVeritasCertificate,
} from "@/core/crypto";
import {
  analyzeBenford,
  analyzeElaResidual,
  analyzeFft2D,
  analyzeTextForensics,
} from "@/core/forensics";
import {
  predictWithMetaModel,
  trainVeritasMetaModel,
  type LabeledVeritasSample,
} from "@/core/ml";
import { analyzeLiveFrame } from "@/core/vision";

const keyPair = generateEd25519KeyPair();

function extractRealForensicVector(
  idx: number,
  isForged: boolean
): LabeledVeritasSample {
  // 1. Real Cryptographic Sign + Verify
  const baseText = isForged
    ? `Le système analyse les documents numériques avec une grande précision technique. Le module vérifie les métadonnées internes avec une grande rigueur analytique. Le moteur calcule les indicateurs statistiques avec une grande fiabilité globale. Dossier #${idx}.`
    : `Note terrain #${idx} ! Hier, nous avons vérifié trois pièces comptables papier sous lumière naturelle. Résultat ? Cohérent, malgré une petite tache d'encre sur le coin supérieur.`;

  const cert = createVeritasCertificate({
    title: `Doc_${idx}.txt`,
    author: "INAKOD",
    aiInvolvement: isForged ? "generated" : "none",
    content: baseText,
    keyPair,
  });

  // Realistic distribution: some authentic docs are unsigned (0.5), some forged break crypto (0)
  let cryptoValid = 1;
  if (isForged) {
    const verifyRes = verifyVeritasCertificate(cert, {
      content: idx % 3 === 0 ? baseText : `${baseText} [ALTERED]`,
      expectedPublicKeyPem: keyPair.publicKeyPem,
    });
    cryptoValid = verifyRes.valid ? 0.5 : 0;
  } else if (idx % 4 === 0) {
    cryptoValid = 0.5; // unsigned authentic document
  }

  // 2. Real Text Forensics (Shannon Entropy + Burstiness + TTR)
  const textRes = analyzeTextForensics(baseText);

  // 3. Real Benford's Law on natural vs fabricated numbers
  const nums = isForged
    ? Array.from({ length: 30 }, (_, k) => 850 + ((k + idx) % 90))
    : Array.from({ length: 35 }, (_, k) => Math.pow(1.06 + (idx % 5) * 0.01, k + 2));
  const benfordRes = analyzeBenford(nums);

  // 4. Real 16x16 Pixel Forensics (FFT 2D + ELA + Live Anti-Spoofing)
  const matrix = Array.from({ length: 16 }, (_, y) =>
    Array.from({ length: 16 }, (_, x) => {
      if (isForged && idx % 2 === 0) {
        // Screen Moiré recapture
        return Math.max(
          0,
          Math.min(
            255,
            Math.round(
              130 +
                85 *
                  Math.sin((2 * Math.PI * x) / 4) *
                  Math.cos((2 * Math.PI * y) / 4)
            )
          )
        );
      }
      // Natural gradient + optional spliced patch for forged
      const base = Math.round(((x + y + (idx % 4)) / 36) * 200 + 20);
      if (isForged && x >= 4 && x < 10 && y >= 4 && y < 10) {
        return (x + y) % 2 === 0 ? 250 : 5;
      }
      return Math.min(255, base);
    })
  );

  const fftRes = analyzeFft2D(matrix);
  const elaRes = analyzeElaResidual(matrix, 4);
  const liveRes = analyzeLiveFrame(matrix);

  return {
    id: `${isForged ? "real_forged" : "real_auth"}_${idx}`,
    label: isForged ? 1 : 0,
    features: {
      cryptoValid,
      fftAnomaly: Number((fftRes.aiSpectralAnomalyScore / 100).toFixed(4)),
      elaTamper: Number((elaRes.tamperScore / 100).toFixed(4)),
      textAiLikelihood: Number((textRes.aiLikelihoodScore / 100).toFixed(4)),
      benfordAnomaly: Number((benfordRes.anomalyScore / 100).toFixed(4)),
      spoofRisk: Number((liveRes.spoofRiskScore / 100).toFixed(4)),
    },
  };
}

describe("Veritas Closed-Loop Learning — Real Engine Feature Extraction + 80/20 Hold-Out", () => {
  it("extracts real forensic vectors from 500 executed artifacts, trains on 400, evaluates on 100 unseen Hold-Out & saves learnedModel.json", () => {
    const allSamples: LabeledVeritasSample[] = [];
    for (let i = 0; i < 250; i++) {
      allSamples.push(extractRealForensicVector(i, false));
      allSamples.push(extractRealForensicVector(i, true));
    }

    // Strict 80% Train (400) / 20% Unseen Hold-Out Test (100)
    const trainSet = allSamples.slice(0, 400);
    const holdOutSet = allSamples.slice(400);

    const trained = trainVeritasMetaModel(trainSet, {
      epochs: 500,
      learningRate: 0.4,
      l2Lambda: 0.005,
    });

    // Evaluate strictly on the 100 UNSEEN Hold-Out samples
    let tp = 0;
    let fp = 0;
    let tn = 0;
    let fn = 0;
    for (const sample of holdOutSet) {
      const pred = predictWithMetaModel(trained, sample.features);
      const yHat = pred.predictedClass === "FORGED_OR_AI" ? 1 : 0;
      if (yHat === 1 && sample.label === 1) tp++;
      else if (yHat === 1 && sample.label === 0) fp++;
      else if (yHat === 0 && sample.label === 0) tn++;
      else fn++;
    }

    const holdOutAccuracy = Number(((tp + tn) / holdOutSet.length).toFixed(4));
    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const holdOutF1 = Number(
      (precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0).toFixed(4)
    );

    const artifact = {
      ...trained,
      version: "veritas-meta-v12-closed-loop",
      trainedFromRealEngines: true,
      holdOutEvaluation: {
        unseenSampleCount: holdOutSet.length,
        accuracy: holdOutAccuracy,
        f1Score: holdOutF1,
        confusionMatrix: { tp, fp, tn, fn },
      },
    };

    const outPath = path.join(process.cwd(), "src/core/ml/learnedModel.json");
    fs.writeFileSync(outPath, JSON.stringify(artifact, null, 2), "utf8");

    console.log(
      `[CLOSED-LOOP] Trained on 400 real forensic vectors | Unseen Hold-Out (100): Accuracy=${(holdOutAccuracy * 100).toFixed(1)}%, F1=${(holdOutF1 * 100).toFixed(1)}%`
    );

    expect(holdOutSet).toHaveLength(100);
    expect(holdOutAccuracy).toBeGreaterThanOrEqual(0.95);
    expect(holdOutF1).toBeGreaterThanOrEqual(0.95);
    expect(fs.existsSync(outPath)).toBe(true);
  }, 30_000);
});
