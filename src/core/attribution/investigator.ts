import {
  verifyVeritasCertificate,
  type VeritasCertificate,
} from "@/core/crypto";
import {
  analyzeBenford,
  analyzeBinaryMetadata,
  extractNumbersFromText,
} from "@/core/forensics";
import {
  compareMultiFileSources,
  fingerprintAudio,
  fingerprintCode,
  fingerprintImage,
  fingerprintText,
  fingerprintVideo,
  type AttributionModality,
  type ModalityFingerprintResult,
} from "./fingerprinting";

export interface ForensicQuestionAnswer {
  id: string;
  question: string;
  answer: "YES" | "NO" | "LIKELY" | "UNLIKELY" | "INDETERMINATE";
  explanation: string;
}

export interface NineQuestionInvestigationReport {
  modality: AttributionModality;
  fingerprint: ModalityFingerprintResult;
  questions: ForensicQuestionAnswer[];
  multiFileCorrelation?: ReturnType<typeof compareMultiFileSources>;
}

export interface InvestigationInput {
  modality: AttributionModality;
  text?: string;
  code?: string;
  pixelMatrix?: number[][];
  videoFrames?: number[][][];
  audioSamples?: number[];
  fileBase64?: string;
  fileName?: string;
  certificate?: VeritasCertificate;
  comparisonFiles?: Array<{ name: string; pixelMatrix?: number[][]; text?: string }>;
}

/**
 * Runs a complete multimodal investigation and explicitly answers all 9 core
 * forensic questions requested for Veritas.
 */
export function runNineQuestionInvestigation(
  input: InvestigationInput
): NineQuestionInvestigationReport {
  const binaryBuffer = input.fileBase64
    ? Buffer.from(input.fileBase64, "base64")
    : undefined;

  let fingerprint: ModalityFingerprintResult;
  if (input.modality === "text") {
    if (!input.text) throw new Error("`text` is required for text modality.");
    fingerprint = fingerprintText(input.text);
  } else if (input.modality === "code") {
    if (!input.code) throw new Error("`code` is required for code modality.");
    fingerprint = fingerprintCode(input.code);
  } else if (input.modality === "image") {
    if (!input.pixelMatrix)
      throw new Error("`pixelMatrix` is required for image modality.");
    fingerprint = fingerprintImage(input.pixelMatrix, binaryBuffer);
  } else if (input.modality === "video") {
    if (!input.videoFrames)
      throw new Error("`videoFrames` is required for video modality.");
    fingerprint = fingerprintVideo(input.videoFrames);
  } else {
    if (!input.audioSamples)
      throw new Error("`audioSamples` is required for audio modality.");
    fingerprint = fingerprintAudio(input.audioSamples);
  }

  const meta = binaryBuffer
    ? analyzeBinaryMetadata(binaryBuffer, {
        declaredFormat: input.fileName?.split(".").pop(),
      })
    : undefined;

  const cryptoCheck = input.certificate
    ? verifyVeritasCertificate(input.certificate, {
        content: input.text ?? input.code,
      })
    : undefined;

  const benford = input.text
    ? analyzeBenford(extractNumbersFromText(input.text))
    : undefined;

  const multiFileCorrelation =
    input.comparisonFiles && input.comparisonFiles.length >= 2
      ? compareMultiFileSources(input.comparisonFiles)
      : undefined;

  const probs = fingerprint.probabilities;
  const cond = probs.conditionalAttribution;

  const questions: ForensicQuestionAnswer[] = [
    {
      id: "Q1",
      question: "Ce fichier a-t-il été créé ou substantiellement modifié par une IA ?",
      answer:
        probs.aiGenerationLikelihood >= 65
          ? "LIKELY"
          : probs.aiGenerationLikelihood <= 30
            ? "UNLIKELY"
            : "INDETERMINATE",
      explanation: `AI Generation Likelihood = ${probs.aiGenerationLikelihood}% · AI Assisted Likelihood = ${probs.aiAssistedLikelihood}% · AI Content Ratio estimé = ${probs.aiContentRatioPercent}%.`,
    },
    {
      id: "Q2",
      question: "Peut-on identifier le modèle ou la famille qui l'a généré ?",
      answer: cond.isIndeterminate ? "INDETERMINATE" : "LIKELY",
      explanation: cond.isIndeterminate
        ? cond.note
        : `Famille conditionnelle la plus probable P(Famille | IA) : ${cond.topFamily} (${Math.round((cond.conditionalProbabilities[cond.topFamily] ?? 0) * 100)}%).`,
    },
    {
      id: "Q3",
      question: "A-t-il été modifié après sa création ?",
      answer:
        cryptoCheck?.verdict === "TAMPERED" ||
        meta?.pdfDetails?.incrementalEditsDetected ||
        fingerprint.deepfakeMetrics?.faceSwapSuspected
          ? "YES"
          : cryptoCheck?.valid
            ? "NO"
            : "INDETERMINATE",
      explanation:
        cryptoCheck?.verdict === "TAMPERED"
          ? "Empreinte SHA-256 / Ed25519 brisée : modification post-création prouvée."
          : meta?.pdfDetails?.incrementalEditsDetected
            ? `PDF modifié après création (${meta.pdfDetails.eofMarkerCount} marqueurs %%EOF).`
            : fingerprint.deepfakeMetrics?.faceSwapSuspected
              ? "Anomalie ELA / discontinuité centre-périphérie indiquant une retouche locale."
              : cryptoCheck?.valid
                ? "Aucune modification depuis la signature cryptographique."
                : "Aucune preuve cryptographique initiale fournie pour prouver l'absence de retouche.",
    },
    {
      id: "Q4",
      question: "Peut-on retrouver des traces de son origine ?",
      answer:
        meta?.c2paMarkerPresent ||
        (meta?.softwareSignatures.length ?? 0) > 0 ||
        (meta?.aiGeneratorSignatures.length ?? 0) > 0 ||
        Boolean(cryptoCheck)
          ? "YES"
          : "INDETERMINATE",
      explanation: meta
        ? `Logiciels: ${meta.softwareSignatures.join(", ") || "aucun"} · Générateurs IA: ${meta.aiGeneratorSignatures.join(", ") || "aucun"} · C2PA: ${meta.c2paMarkerPresent ? "présent" : "absent"}.`
        : "Aucun fichier binaire fourni pour inspecter les marqueurs d'origine.",
    },
    {
      id: "Q5",
      question: "Les métadonnées sont-elles cohérentes avec le contenu ?",
      answer: !meta
        ? "INDETERMINATE"
        : meta.magicBytesValid && !meta.pdfDetails?.dateMismatch
          ? "YES"
          : "NO",
      explanation: !meta
        ? "Métadonnées binaires non fournies."
        : meta.magicBytesValid
          ? `Format ${meta.detectedFormat} cohérent (anomalie métadonnées: ${meta.metadataAnomalyScore}/100).`
          : `Incohérence critique d'en-tête : format détecté ${meta.detectedFormat} vs déclaré ${meta.declaredFormat}.`,
    },
    {
      id: "Q6",
      question: "Le document présente-t-il des anomalies statistiques ?",
      answer:
        benford?.conformity === "NON_CONFORMITY" ||
        probs.aiGenerationLikelihood >= 60
          ? "YES"
          : benford?.sufficientSample || probs.aiGenerationLikelihood <= 35
            ? "NO"
            : "INDETERMINATE",
      explanation: benford?.sufficientSample
        ? `Loi de Benford: ${benford.conformity} (MAD=${benford.meanAbsoluteDeviation}) · Score statistique IA: ${probs.aiGenerationLikelihood}%.`
        : `Signaux statistiques: ${fingerprint.signals[0] ?? "aucune anomalie majeure"}.`,
    },
    {
      id: "Q7",
      question: "Plusieurs fichiers proviennent-ils d'une même source ?",
      answer: !multiFileCorrelation
        ? "INDETERMINATE"
        : multiFileCorrelation.sameSourceLikely
          ? "LIKELY"
          : "UNLIKELY",
      explanation: !multiFileCorrelation
        ? "Fournissez au moins 2 fichiers dans `comparisonFiles` pour activer la corrélation de source."
        : `Similarité moyenne multi-fichiers : ${multiFileCorrelation.averageSimilarityPercent}%.`,
    },
    {
      id: "Q8",
      question:
        "Peut-on prouver cryptographiquement que le fichier n'a pas changé depuis son acquisition ?",
      answer: !cryptoCheck ? "NO" : cryptoCheck.valid ? "YES" : "NO",
      explanation: !cryptoCheck
        ? "Aucun certificat Veritas (Ed25519/SHA-256) joint à ce fichier."
        : cryptoCheck.summary,
    },
    {
      id: "Q9",
      question:
        "Peut-on expliquer précisément pourquoi le système suspecte (ou non) une manipulation ?",
      answer: "YES",
      explanation: fingerprint.signals.join(" | "),
    },
  ];

  return {
    modality: input.modality,
    fingerprint,
    questions,
    multiFileCorrelation,
  };
}
