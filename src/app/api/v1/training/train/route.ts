import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getActiveDataset,
  predictWithMetaModel,
  setActiveTrainedModel,
  trainVeritasMetaModel,
  type LabeledVeritasSample,
} from "@/core/ml";

const featureSchema = z.object({
  cryptoValid: z.number().min(0).max(1),
  fftAnomaly: z.number().min(0).max(1),
  elaTamper: z.number().min(0).max(1),
  textAiLikelihood: z.number().min(0).max(1),
  benfordAnomaly: z.number().min(0).max(1),
  spoofRisk: z.number().min(0).max(1),
});

const trainSchema = z.object({
  dataset: z
    .array(
      z.object({
        id: z.string().optional(),
        features: featureSchema,
        label: z.union([z.literal(0), z.literal(1)]),
      })
    )
    .min(4)
    .max(5000)
    .optional(),
  epochs: z.number().int().min(10).max(2000).optional().default(300),
  learningRate: z.number().positive().max(5).optional().default(0.35),
  l2Lambda: z.number().min(0).max(1).optional().default(0.01),
  predictFeatures: featureSchema.optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = trainSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const dataset: LabeledVeritasSample[] =
      parsed.data.dataset ?? getActiveDataset();

    const model = trainVeritasMetaModel(dataset, {
      epochs: parsed.data.epochs,
      learningRate: parsed.data.learningRate,
      l2Lambda: parsed.data.l2Lambda,
    });
    setActiveTrainedModel(model);

    const prediction = parsed.data.predictFeatures
      ? predictWithMetaModel(model, parsed.data.predictFeatures)
      : undefined;

    return NextResponse.json(
      {
        status: "trained",
        usedDefaultDataset: !parsed.data.dataset,
        model,
        prediction,
      },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "TRAINING_FAILED", message },
      { status: 400 }
    );
  }
}
