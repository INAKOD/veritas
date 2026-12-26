import {
  getActiveTrainedModel,
  predictWithMetaModel,
  type VeritasFeatureVector,
} from "@/core/ml";

export interface IndependentEngineVerdict {
  engineName: string;
  verdict: "AUTHENTIC" | "SUSPICIOUS" | "INDETERMINATE";
  score: number; // 0..100 authenticity
  rationale: string;
}

export interface DisputeProtocolReport {
  consensus: "UNANIMOUS_AUTHENTIC" | "UNANIMOUS_SUSPICIOUS" | "DISAGREEMENT_FLAGGED";
  disagreementDetected: boolean;
  engineVerdicts: IndependentEngineVerdict[];
  revisedConclusion: string;
}

/**
 * Veritas Independent Dispute Protocol:
 * Runs 3 independent evaluators without letting one blindly trust another,
 * and explicitly surfaces disagreements for counter-expertise / legal auditability.
 */
export function runIndependentDisputeProtocol(
  features: VeritasFeatureVector
): DisputeProtocolReport {
  // Engine 1: Strict Cryptographic / Provenance Verifier
  const cryptoVerdict: IndependentEngineVerdict =
    features.cryptoValid >= 0.9
      ? {
          engineName: "Crypto-Provenance-Engine",
          verdict: "AUTHENTIC",
          score: 100,
          rationale: "Preuve cryptographique Ed25519/SHA-256 valide.",
        }
      : features.cryptoValid <= 0.1
        ? {
            engineName: "Crypto-Provenance-Engine",
            verdict: "SUSPICIOUS",
            score: 0,
            rationale: "Signature cryptographique invalide ou brisée.",
          }
        : {
            engineName: "Crypto-Provenance-Engine",
            verdict: "INDETERMINATE",
            score: 50,
            rationale: "Aucune attestation cryptographique fournie.",
          };

  // Engine 2: Pure Mathematical Signal Forensics (FFT + ELA + Benford + Spoof)
  const avgAnomaly =
    (features.fftAnomaly +
      features.elaTamper +
      features.benfordAnomaly +
      features.spoofRisk) /
    4;
  const mathScore = Math.round((1 - avgAnomaly) * 100);
  const mathVerdict: IndependentEngineVerdict = {
    engineName: "Math-Signal-Forensics-Engine",
    verdict:
      mathScore >= 65
        ? "AUTHENTIC"
        : mathScore <= 45
          ? "SUSPICIOUS"
          : "INDETERMINATE",
    score: mathScore,
    rationale: `Moyenne d'anomalie spectrale/ELA/Benford/Spoof : ${Math.round(avgAnomaly * 100)}%.`,
  };

  // Engine 3: Trained L2 Meta-Model
  const mlPred = predictWithMetaModel(getActiveTrainedModel(), features);
  const mlVerdict: IndependentEngineVerdict = {
    engineName: "Veritas-L2-MetaModel",
    verdict: mlPred.predictedClass === "AUTHENTIC" ? "AUTHENTIC" : "SUSPICIOUS",
    score: mlPred.authenticityScore,
    rationale: `Probabilité de falsification ML : ${Math.round(mlPred.tamperProbability * 100)}%.`,
  };

  const engineVerdicts = [cryptoVerdict, mathVerdict, mlVerdict];
  const nonIndet = engineVerdicts.filter((v) => v.verdict !== "INDETERMINATE");
  const hasAuth = nonIndet.some((v) => v.verdict === "AUTHENTIC");
  const hasSusp = nonIndet.some((v) => v.verdict === "SUSPICIOUS");

  const disagreementDetected = hasAuth && hasSusp;
  let consensus: DisputeProtocolReport["consensus"] = "DISAGREEMENT_FLAGGED";
  let revisedConclusion =
    "Désaccord explicite entre moteurs indépendants : contre-expertise humaine recommandée (Veritas ne masque pas les contradictions).";

  if (!disagreementDetected && hasAuth) {
    consensus = "UNANIMOUS_AUTHENTIC";
    revisedConclusion =
      "Consensus unanime des moteurs indépendants en faveur de l'authenticité.";
  } else if (!disagreementDetected && hasSusp) {
    consensus = "UNANIMOUS_SUSPICIOUS";
    revisedConclusion =
      "Consensus unanime des moteurs indépendants signalant une forte suspicion de manipulation.";
  }

  return {
    consensus,
    disagreementDetected,
    engineVerdicts,
    revisedConclusion,
  };
}
