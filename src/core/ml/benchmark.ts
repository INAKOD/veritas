import {
  createVeritasCertificate,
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
import { analyzeLiveFrame } from "@/core/vision";
import { verifyClaimAgainstSources } from "./claimVerifier";
import {
  getDefaultTrainingDataset,
  predictWithMetaModel,
  trainVeritasMetaModel,
} from "./metaModel";

export interface BenchmarkCaseResult {
  id: string;
  category: string;
  name: string;
  passed: boolean;
  detail: string;
}

export interface VeritasBenchmarkReport {
  totalCases: number;
  passedCases: number;
  passRatePercent: number;
  durationMs: number;
  metaModelF1: number;
  metaModelAuc: number;
  cases: BenchmarkCaseResult[];
}

/**
 * Executes an end-to-end live adversarial benchmark across every Veritas pillar
 * (Crypto, FFT 2D, ELA, Benford, Text Forensics, dHash, Live Anti-Spoofing, Claim NLI, Meta-Model).
 */
export function runAdversarialBenchmark(): VeritasBenchmarkReport {
  const start = Date.now();
  const cases: BenchmarkCaseResult[] = [];

  // 1. Crypto 1-byte tamper attack
  const cert = createVeritasCertificate({
    title: "Benchmark.txt",
    author: "INAKOD",
    aiInvolvement: "none",
    content: "Montant certifié: 1200 EUR",
  });
  const tamperedVerify = verifyVeritasCertificate(cert, {
    content: "Montant certifié: 9200 EUR",
  });
  cases.push({
    id: "ADV-01",
    category: "Cryptography",
    name: "1-byte content tamper attack",
    passed: !tamperedVerify.valid && tamperedVerify.verdict === "TAMPERED",
    detail: `Verdict: ${tamperedVerify.verdict}`,
  });

  // 2. AI-involvement claim forgery attack
  const forgedCert = structuredClone(cert);
  forgedCert.payload.aiInvolvement = "generated";
  const forgedVerify = verifyVeritasCertificate(forgedCert);
  cases.push({
    id: "ADV-02",
    category: "Cryptography",
    name: "Certificate AI-label forgery attack",
    passed: !forgedVerify.valid && forgedVerify.verdict === "INVALID_SIGNATURE",
    detail: `Verdict: ${forgedVerify.verdict}`,
  });

  // 3. Moiré screen recapture attack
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
  const fftRes = analyzeFft2D(moire);
  cases.push({
    id: "ADV-03",
    category: "FFT-2D",
    name: "Periodic screen Moiré detection",
    passed: fftRes.moireSuspected,
    detail: `Peak/Mean: ${fftRes.peakToMeanRatio}, Anomaly: ${fftRes.aiSpectralAnomalyScore}`,
  });

  // 4. Localized splice / inpainting attack (ELA)
  const spliced = Array.from({ length: 32 }, (_, y) =>
    Array.from({ length: 32 }, (_, x) =>
      Math.round(((x + y) / 64) * 210 + 20)
    )
  );
  for (let y = 6; y < 14; y++) {
    for (let x = 14; x < 22; x++) {
      spliced[y][x] = (x + y) % 2 === 0 ? 250 : 5;
    }
  }
  const elaRes = analyzeElaResidual(spliced, 4);
  cases.push({
    id: "ADV-04",
    category: "ELA-Heatmap",
    name: "Localized patch splice detection",
    passed: elaRes.tamperScore >= 45 && elaRes.suspiciousBlockCount > 0,
    detail: `TamperScore: ${elaRes.tamperScore}, Blocks: ${elaRes.suspiciousBlockCount}`,
  });

  // 5. Benford's law invoice fraud attack
  const fakeInvoices = Array.from({ length: 50 }, (_, i) => 850 + i * 2);
  const benfordRes = analyzeBenford(fakeInvoices);
  cases.push({
    id: "ADV-05",
    category: "Benford-Law",
    name: "Fabricated financial invoice detection",
    passed: benfordRes.conformity === "NON_CONFORMITY",
    detail: `MAD: ${benfordRes.meanAbsoluteDeviation}, Score: ${benfordRes.anomalyScore}`,
  });

  // 6. Perceptual hash resilience under brightness attack
  const baseImg = Array.from({ length: 32 }, (_, y) =>
    Array.from({ length: 32 }, (_, x) => Math.round(((x + y) / 64) * 200 + 20))
  );
  const brightImg = baseImg.map((r) => r.map((v) => Math.min(255, v + 22)));
  const sim = perceptualSimilarity(computeDHash(baseImg), computeDHash(brightImg));
  cases.push({
    id: "ADV-06",
    category: "Perceptual-Hash",
    name: "dHash resilience under brightness shift",
    passed: sim.verdict === "IDENTICAL_OR_NEAR_DUPLICATE",
    detail: `Hamming: ${sim.hammingDistance}, Similarity: ${sim.similarityPercent}%`,
  });

  // 7. Live camera screen spoof vs real paper
  const liveSpoof = analyzeLiveFrame(moire);
  cases.push({
    id: "ADV-07",
    category: "Live-Vision",
    name: "Live anti-spoofing blocks screen recapture",
    passed: liveSpoof.verdict === "SCREEN_SPOOF_SUSPECTED",
    detail: `Verdict: ${liveSpoof.verdict}, SpoofRisk: ${liveSpoof.spoofRiskScore}%`,
  });

  // 8. Linguistic burstiness comparison (human vs uniform synthetic)
  const humanTxt =
    "Incroyable ! Hier, trois factures papier froissées ont été scannées sans erreur. Résultat ? Impeccable ! Même en tentant de piéger l'algorithme avec un chiffre modifié, la détection s'est déclenchée instantanément.";
  const aiTxt =
    "Le système analyse les documents numériques avec une grande précision technique. Le module vérifie les métadonnées internes avec une grande rigueur analytique. Le moteur calcule les indicateurs statistiques avec une grande fiabilité globale.";
  const hRes = analyzeTextForensics(humanTxt);
  const aRes = analyzeTextForensics(aiTxt);
  cases.push({
    id: "ADV-08",
    category: "Text-Forensics",
    name: "Higher AI-likelihood on uniform synthetic prose",
    passed: aRes.aiLikelihoodScore > hRes.aiLikelihoodScore,
    detail: `Human AI%: ${hRes.aiLikelihoodScore} vs Synthetic AI%: ${aRes.aiLikelihoodScore}`,
  });

  // 9. Claim contradiction detection (fabricated date/number)
  const claimRes = verifyClaimAgainstSources(
    "Le projet Veritas a atteint 950 tests en 2020.",
    ["Le projet Veritas a dépassé 100 tests automatisés en 2026."]
  );
  cases.push({
    id: "ADV-09",
    category: "Claim-NLI",
    name: "Contradictory numerical claim detection",
    passed: claimRes.verdict === "CONTRADICTED",
    detail: `Verdict: ${claimRes.verdict}, Confidence: ${claimRes.confidence}%`,
  });

  // 10. Meta-Model training convergence & inference
  const model = trainVeritasMetaModel(getDefaultTrainingDataset(), {
    epochs: 300,
  });
  const forgedPred = predictWithMetaModel(model, {
    cryptoValid: 0,
    fftAnomaly: 0.85,
    elaTamper: 0.88,
    textAiLikelihood: 0.82,
    benfordAnomaly: 0.8,
    spoofRisk: 0.75,
  });
  cases.push({
    id: "ADV-10",
    category: "Meta-Model-ML",
    name: "Meta-Model F1 >= 0.90 and catches forged sample",
    passed:
      model.metrics.f1Score >= 0.9 &&
      forgedPred.predictedClass === "FORGED_OR_AI",
    detail: `F1: ${model.metrics.f1Score}, AUC: ${model.metrics.rocAuc}, Pred: ${forgedPred.predictedClass}`,
  });

  const passedCases = cases.filter((c) => c.passed).length;
  return {
    totalCases: cases.length,
    passedCases,
    passRatePercent: Number(((passedCases / cases.length) * 100).toFixed(1)),
    durationMs: Date.now() - start,
    metaModelF1: model.metrics.f1Score,
    metaModelAuc: model.metrics.rocAuc,
    cases,
  };
}
