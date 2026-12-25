import {
  analyzeElaResidual,
  analyzeFft2D,
  computeDHash,
  computeVeritasTrustScore,
  type ElaResidualAnalysis,
  type Fft2DAnalysis,
  type VeritasTrustReport,
} from "@/core/forensics";
import { analyzeDocumentEdges, type DocumentFramingAnalysis } from "./edges";
import { analyzeFrameQuality, type FrameQualityMetrics } from "./quality";

export interface LiveFrameAnalysisResult {
  verdict: "REAL_DOCUMENT_LIKELY" | "BLURRY_RESCAN" | "SCREEN_SPOOF_SUSPECTED";
  isRealPaperLikely: boolean;
  spoofRiskScore: number; // 0..100 (higher = likely filming a screen / spoof)
  quality: FrameQualityMetrics;
  framing: DocumentFramingAnalysis;
  fft: Fft2DAnalysis;
  ela: ElaResidualAnalysis;
  dHash: string;
  trustReport: VeritasTrustReport;
  recommendations: string[];
}

/**
 * Full Day 3 Live Camera analysis pipeline:
 * Combines optical focus (Laplacian variance), specular glare, Sobel document framing,
 * 2D FFT Moiré detection, ELA residual heatmap, and perceptual dHash.
 */
export function analyzeLiveFrame(matrix: number[][]): LiveFrameAnalysisResult {
  const quality = analyzeFrameQuality(matrix);
  const framing = analyzeDocumentEdges(matrix);
  const fft = analyzeFft2D(matrix);
  const ela = analyzeElaResidual(matrix, 4);
  const dHash = computeDHash(matrix);

  let spoofRisk = 0;
  const recommendations: string[] = [];

  if (fft.moireSuspected) {
    spoofRisk += 55;
    recommendations.push(
      "Alerte Moiré FFT 2D : motif périodique typique d'un écran filmé détecté."
    );
  }
  if (quality.glareSuspected) {
    spoofRisk += 30;
    recommendations.push(
      `Reflet spéculaire élevé (${(quality.glareRatio * 100).toFixed(1)}%) : évitez les écrans brillants ou changez l'angle d'éclairage.`
    );
  }
  if (quality.exposureStatus !== "BALANCED") {
    spoofRisk += 10;
    recommendations.push(
      `Exposition ${quality.exposureStatus === "UNDEREXPOSED" ? "trop sombre" : "surexposée"} : ajustez la lumière.`
    );
  }
  if (quality.isBlurry) {
    recommendations.push(
      `Image floue (variance Laplacien ${quality.laplacianVariance}) : stabilisez la caméra et refaites la mise au point.`
    );
  }
  if (!framing.documentDetected) {
    recommendations.push(framing.framingGuidance);
  }

  const spoofRiskScore = Math.round(Math.min(100, Math.max(0, spoofRisk)));

  let verdict: LiveFrameAnalysisResult["verdict"] = "REAL_DOCUMENT_LIKELY";
  if (spoofRiskScore >= 50) {
    verdict = "SCREEN_SPOOF_SUSPECTED";
  } else if (quality.isBlurry) {
    verdict = "BLURRY_RESCAN";
  }

  const isRealPaperLikely = verdict === "REAL_DOCUMENT_LIKELY";

  if (recommendations.length === 0) {
    recommendations.push(
      "Capture nette et cohérente avec un document physique réel. Prêt pour certification Veritas."
    );
  }

  const trustReport = computeVeritasTrustScore({
    fftAnomalyScore: Math.max(fft.aiSpectralAnomalyScore, spoofRiskScore),
    elaTamperScore: ela.tamperScore,
  });

  return {
    verdict,
    isRealPaperLikely,
    spoofRiskScore,
    quality,
    framing,
    fft,
    ela,
    dHash,
    trustReport,
    recommendations,
  };
}
