import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  analyzeBenford,
  analyzeElaResidual,
  analyzeFft2D,
  computeDHash,
  computeVeritasTrustScore,
  perceptualSimilarity,
} from "@/core/forensics";

const analyzeForensicsSchema = z
  .object({
    pixelMatrix: z
      .array(z.array(z.number().min(0).max(255)).min(4).max(128))
      .min(4)
      .max(128)
      .optional(),
    blockSize: z.number().int().min(2).max(16).optional().default(4),
    referenceDHash: z
      .string()
      .regex(/^[0-9a-fA-F]{16}$/)
      .optional(),
    numbers: z.array(z.number().finite()).max(10_000).optional(),
  })
  .refine((d) => d.pixelMatrix !== undefined || (d.numbers && d.numbers.length > 0), {
    message: "Provide `pixelMatrix` and/or `numbers`.",
  });

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = analyzeForensicsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { pixelMatrix, blockSize, referenceDHash, numbers } = parsed.data;

    const fft = pixelMatrix ? analyzeFft2D(pixelMatrix) : undefined;
    const ela = pixelMatrix
      ? analyzeElaResidual(pixelMatrix, blockSize)
      : undefined;
    const dHash = pixelMatrix ? computeDHash(pixelMatrix) : undefined;
    const perceptualMatch =
      dHash && referenceDHash
        ? perceptualSimilarity(dHash, referenceDHash)
        : undefined;
    const benford =
      numbers && numbers.length > 0 ? analyzeBenford(numbers) : undefined;

    const trustReport = computeVeritasTrustScore({
      fftAnomalyScore: fft?.aiSpectralAnomalyScore,
      elaTamperScore: ela?.tamperScore,
      benfordAnomalyScore: benford?.sufficientSample
        ? benford.anomalyScore
        : undefined,
    });

    return NextResponse.json(
      {
        status: "analyzed",
        fft,
        ela,
        dHash,
        perceptualMatch,
        benford,
        trustReport,
      },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "FORENSICS_ANALYSIS_FAILED", message },
      { status: 400 }
    );
  }
}
