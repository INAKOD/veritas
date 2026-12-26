import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runNineQuestionInvestigation } from "@/core/attribution";
import type { VeritasCertificate } from "@/core/crypto";

const attributionSchema = z.object({
  modality: z.enum(["text", "image", "video", "audio", "code"]),
  text: z.string().max(100_000).optional(),
  code: z.string().max(100_000).optional(),
  pixelMatrix: z
    .array(z.array(z.number().min(0).max(255)).min(4).max(128))
    .min(4)
    .max(128)
    .optional(),
  videoFrames: z
    .array(
      z
        .array(z.array(z.number().min(0).max(255)).min(4).max(64))
        .min(4)
        .max(64)
    )
    .min(2)
    .max(30)
    .optional(),
  audioSamples: z.array(z.number().finite()).min(16).max(10_000).optional(),
  fileBase64: z.string().min(6).optional(),
  fileName: z.string().max(200).optional(),
  certificate: z.unknown().optional(),
  comparisonFiles: z
    .array(
      z.object({
        name: z.string().min(1),
        text: z.string().optional(),
        pixelMatrix: z
          .array(z.array(z.number().min(0).max(255)).min(4).max(64))
          .min(4)
          .max(64)
          .optional(),
      })
    )
    .max(10)
    .optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = attributionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const report = runNineQuestionInvestigation({
      ...parsed.data,
      certificate: parsed.data.certificate as VeritasCertificate | undefined,
    });

    return NextResponse.json({ status: "investigated", ...report }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "ATTRIBUTION_FAILED", message },
      { status: 400 }
    );
  }
}
