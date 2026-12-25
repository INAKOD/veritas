import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createVeritasCertificate,
  verifyVeritasCertificate,
  type VeritasCertificate,
} from "@/core/crypto";
import {
  analyzeBenford,
  analyzeBinaryMetadata,
  analyzeElaResidual,
  analyzeFft2D,
  analyzeTextForensics,
  computeDHash,
  computeVeritasTrustScore,
  extractNumbersFromText,
} from "@/core/forensics";
import {
  getActiveDataset,
  predictWithMetaModel,
  trainVeritasMetaModel,
  verifyClaimAgainstSources,
} from "@/core/ml";

const fullAuditSchema = z
  .object({
    title: z.string().min(1).max(200).optional().default("Veritas Full Audit"),
    author: z.string().min(1).max(120).optional().default("INAKOD"),
    text: z.string().max(100_000).optional(),
    numbers: z.array(z.number().finite()).max(10_000).optional(),
    pixelMatrix: z
      .array(z.array(z.number().min(0).max(255)).min(4).max(128))
      .min(4)
      .max(128)
      .optional(),
    fileBase64: z.string().min(6).optional(),
    fileName: z.string().max(200).optional(),
    claim: z.string().min(5).max(5000).optional(),
    sources: z.array(z.string().min(1)).max(20).optional(),
    certificate: z.unknown().optional(),
    sealAuditReport: z.boolean().optional().default(true),
  })
  .refine(
    (d) =>
      d.text !== undefined ||
      d.pixelMatrix !== undefined ||
      d.fileBase64 !== undefined ||
      (d.numbers && d.numbers.length > 0) ||
      d.claim !== undefined,
    {
      message:
        "Provide at least one artifact to audit (`text`, `pixelMatrix`, `fileBase64`, `numbers`, or `claim`).",
    }
  );

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = fullAuditSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const enginesExecuted: string[] = [];

    // 1. Optional existing certificate check
    let cryptoResult: ReturnType<typeof verifyVeritasCertificate> | undefined;
    if (d.certificate) {
      cryptoResult = verifyVeritasCertificate(
        d.certificate as VeritasCertificate,
        { content: d.text }
      );
      enginesExecuted.push("cryptography");
    }

    // 2. Text & Benford forensics
    const textForensics = d.text ? analyzeTextForensics(d.text) : undefined;
    if (textForensics) enginesExecuted.push("text_forensics");

    const numList =
      d.numbers && d.numbers.length > 0
        ? d.numbers
        : d.text
          ? extractNumbersFromText(d.text)
          : [];
    const benford = numList.length > 0 ? analyzeBenford(numList) : undefined;
    if (benford?.sufficientSample) enginesExecuted.push("benford_law");

    // 3. Pixel forensics (FFT 2D, ELA, dHash)
    const fft = d.pixelMatrix ? analyzeFft2D(d.pixelMatrix) : undefined;
    const ela = d.pixelMatrix ? analyzeElaResidual(d.pixelMatrix, 4) : undefined;
    const dHash = d.pixelMatrix ? computeDHash(d.pixelMatrix) : undefined;
    if (d.pixelMatrix) enginesExecuted.push("fft2d", "ela_heatmap", "dhash");

    // 4. Binary metadata forensics
    const metadata = d.fileBase64
      ? analyzeBinaryMetadata(Buffer.from(d.fileBase64, "base64"), {
          declaredFormat: d.fileName?.split(".").pop(),
        })
      : undefined;
    if (metadata) enginesExecuted.push("binary_metadata");

    // 5. Claim NLI verification
    const claimCheck =
      d.claim && d.sources && d.sources.length > 0
        ? verifyClaimAgainstSources(d.claim, d.sources)
        : undefined;
    if (claimCheck) enginesExecuted.push("claim_nli");

    // 6. Calibrated Trust Score + Meta-Model Fusion Prediction
    const trustReport = computeVeritasTrustScore({
      cryptoValid: cryptoResult?.valid,
      fftAnomalyScore: fft?.aiSpectralAnomalyScore,
      elaTamperScore: ela?.tamperScore,
      textAiLikelihood: textForensics?.aiLikelihoodScore,
      benfordAnomalyScore: benford?.sufficientSample
        ? benford.anomalyScore
        : undefined,
    });

    const model = trainVeritasMetaModel(getActiveDataset(), { epochs: 200 });
    const metaPrediction = predictWithMetaModel(model, {
      cryptoValid: cryptoResult ? (cryptoResult.valid ? 1 : 0) : 0.5,
      fftAnomaly: (fft?.aiSpectralAnomalyScore ?? 0) / 100,
      elaTamper: (ela?.tamperScore ?? 0) / 100,
      textAiLikelihood: (textForensics?.aiLikelihoodScore ?? 20) / 100,
      benfordAnomaly: benford?.sufficientSample
        ? benford.anomalyScore / 100
        : 0.05,
      spoofRisk: fft?.moireSuspected ? 0.8 : 0.05,
    });
    enginesExecuted.push("meta_model_fusion");

    const auditSummary = {
      title: d.title,
      auditedAt: new Date().toISOString(),
      enginesExecuted,
      trustScore: trustReport.trustScore,
      trustVerdict: trustReport.verdict,
      metaPrediction,
    };

    // 7. Optionally cryptographically seal the audit report itself
    const auditCertificate = d.sealAuditReport
      ? createVeritasCertificate({
          title: `Audit: ${d.title}`,
          author: d.author,
          contentType: "application/vnd.veritas.audit-report+json",
          aiInvolvement: "assisted",
          aiModelsUsed: [model.version],
          content: JSON.stringify(auditSummary),
        })
      : undefined;

    return NextResponse.json(
      {
        status: "audited",
        auditSummary,
        results: {
          cryptoResult,
          textForensics,
          benford,
          fft,
          ela,
          dHash,
          metadata,
          claimCheck,
          trustReport,
          metaPrediction,
        },
        auditCertificate,
      },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "FULL_AUDIT_FAILED", message },
      { status: 400 }
    );
  }
}
