import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  augmentDataset,
  getActiveDataset,
  getDatasetSummary,
  ingestDatasetSamples,
  resetActiveDataset,
} from "@/core/ml/datasetStore";

const featureSchema = z.object({
  cryptoValid: z.number().min(0).max(1),
  fftAnomaly: z.number().min(0).max(1),
  elaTamper: z.number().min(0).max(1),
  textAiLikelihood: z.number().min(0).max(1),
  benfordAnomaly: z.number().min(0).max(1),
  spoofRisk: z.number().min(0).max(1),
});

const ingestSchema = z.object({
  action: z.enum(["ingest", "augment", "reset"]).optional().default("ingest"),
  samples: z
    .array(
      z.object({
        id: z.string().optional(),
        features: featureSchema,
        label: z.union([z.literal(0), z.literal(1)]),
      })
    )
    .max(500)
    .optional(),
  multiplier: z.number().int().min(1).max(5).optional().default(1),
});

export async function GET() {
  const ds = getActiveDataset();
  return NextResponse.json(
    {
      status: "ok",
      summary: getDatasetSummary(ds),
      preview: ds.slice(0, 6),
    },
    { status: 200 }
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = ingestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { action, samples, multiplier } = parsed.data;

    if (action === "reset") {
      const ds = resetActiveDataset();
      return NextResponse.json(
        { status: "reset", summary: getDatasetSummary(ds) },
        { status: 200 }
      );
    }

    if (action === "augment") {
      const base = getActiveDataset();
      const extra = augmentDataset(base, multiplier);
      const summary = ingestDatasetSamples(extra);
      return NextResponse.json(
        { status: "augmented", summary },
        { status: 200 }
      );
    }

    if (!samples || samples.length === 0) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", message: "Provide at least 1 labeled sample." },
        { status: 400 }
      );
    }

    const summary = ingestDatasetSamples(samples);
    return NextResponse.json({ status: "ingested", summary }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "DATASET_OPERATION_FAILED", message },
      { status: 400 }
    );
  }
}
