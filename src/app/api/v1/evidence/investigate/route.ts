import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  detectUnknownPattern,
  evaluateRealityConsistency,
  runIndependentDisputeProtocol,
} from "@/core/evidence";

const evidenceSchema = z.object({
  evidenceItems: z
    .array(
      z.object({
        id: z.string().min(1),
        type: z.enum(["photo", "video", "audio", "document", "article"]),
        timestampIso: z.string().optional(),
        location: z
          .object({
            lat: z.number().min(-90).max(90),
            lon: z.number().min(-180).max(180),
            label: z.string().optional(),
          })
          .optional(),
        lightingAzimuthDeg: z.number().min(0).max(360).optional(),
        weather: z.enum(["sunny", "rainy", "cloudy", "night", "snow"]).optional(),
        audioEvent: z.string().optional(),
        visualEvent: z.string().optional(),
        claimedDate: z.string().optional(),
      })
    )
    .max(50)
    .optional(),
  features: z
    .object({
      cryptoValid: z.number().min(0).max(1),
      fftAnomaly: z.number().min(0).max(1),
      elaTamper: z.number().min(0).max(1),
      textAiLikelihood: z.number().min(0).max(1),
      benfordAnomaly: z.number().min(0).max(1),
      spoofRisk: z.number().min(0).max(1),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = evidenceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { evidenceItems, features } = parsed.data;
    if ((!evidenceItems || evidenceItems.length === 0) && !features) {
      return NextResponse.json(
        {
          error: "INVALID_REQUEST",
          message: "Provide `evidenceItems` and/or `features`.",
        },
        { status: 400 }
      );
    }

    const realityReport =
      evidenceItems && evidenceItems.length > 0
        ? evaluateRealityConsistency(evidenceItems)
        : undefined;
    const unknownPatternReport = features
      ? detectUnknownPattern(features)
      : undefined;
    const disputeReport = features
      ? runIndependentDisputeProtocol(features)
      : undefined;

    return NextResponse.json(
      {
        status: "investigated",
        realityReport,
        unknownPatternReport,
        disputeReport,
      },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "EVIDENCE_INVESTIGATION_FAILED", message },
      { status: 400 }
    );
  }
}
