import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeProvenanceDiff } from "@/core/forensics/diff";

const diffSchema = z.object({
  originalText: z.string().min(1).max(100_000),
  modifiedText: z.string().min(1).max(100_000),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = diffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = analyzeProvenanceDiff(
      parsed.data.originalText,
      parsed.data.modifiedText
    );
    return NextResponse.json({ status: "compared", ...result }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "DIFF_ANALYSIS_FAILED", message },
      { status: 400 }
    );
  }
}
