import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  compareContentLineage,
  runContinuity20Benchmark,
} from "@/core/continuity";

const matrixSchema = z
  .array(z.array(z.number().min(0).max(255)).min(8).max(64))
  .min(8)
  .max(64);

const continuityPostSchema = z.object({
  mode: z.enum(["benchmark20", "compare"]).optional().default("benchmark20"),
  sourceMatrix: matrixSchema.optional(),
  candidateMatrix: matrixSchema.optional(),
});

export async function GET() {
  const report = runContinuity20Benchmark();
  return NextResponse.json(
    {
      status: "completed",
      mode: "benchmark20",
      report,
    },
    { status: 200 }
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = continuityPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { mode, sourceMatrix, candidateMatrix } = parsed.data;
    if (mode === "compare") {
      if (!sourceMatrix || !candidateMatrix) {
        return NextResponse.json(
          {
            error: "INVALID_REQUEST",
            message:
              "Both `sourceMatrix` and `candidateMatrix` are required in compare mode.",
          },
          { status: 400 }
        );
      }
      const comparison = compareContentLineage(sourceMatrix, candidateMatrix);
      return NextResponse.json(
        { status: "compared", mode: "compare", comparison },
        { status: 200 }
      );
    }

    const report = runContinuity20Benchmark(sourceMatrix);
    return NextResponse.json(
      { status: "completed", mode: "benchmark20", report },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "CONTINUITY_FAILED", message },
      { status: 400 }
    );
  }
}
