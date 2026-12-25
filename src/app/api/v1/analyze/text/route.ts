import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  analyzeBenford,
  analyzeTextForensics,
  computeVeritasTrustScore,
  extractNumbersFromText,
} from "@/core/forensics";

const analyzeTextSchema = z.object({
  text: z.string().min(10, "Text must be at least 10 characters.").max(100_000),
  numbers: z.array(z.number().finite()).max(10_000).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = analyzeTextSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { text, numbers } = parsed.data;
    const textForensics = analyzeTextForensics(text);
    const extracted =
      numbers && numbers.length > 0 ? numbers : extractNumbersFromText(text);
    const benford = analyzeBenford(extracted);

    const trustReport = computeVeritasTrustScore({
      textAiLikelihood: textForensics.aiLikelihoodScore,
      benfordAnomalyScore: benford.sufficientSample
        ? benford.anomalyScore
        : undefined,
    });

    return NextResponse.json(
      {
        status: "analyzed",
        textForensics,
        benford,
        trustReport,
      },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "TEXT_ANALYSIS_FAILED", message },
      { status: 400 }
    );
  }
}
