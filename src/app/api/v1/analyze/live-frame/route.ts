import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeLiveFrame } from "@/core/vision";

const liveFrameSchema = z.object({
  pixelMatrix: z
    .array(z.array(z.number().min(0).max(255)).min(4).max(128))
    .min(4)
    .max(128),
  source: z.enum(["webcam", "mobile", "upload", "simulation"]).optional().default("webcam"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = liveFrameSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const analysis = analyzeLiveFrame(parsed.data.pixelMatrix);

    return NextResponse.json(
      {
        status: "scanned",
        source: parsed.data.source,
        ...analysis,
      },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "LIVE_FRAME_ANALYSIS_FAILED", message },
      { status: 400 }
    );
  }
}
