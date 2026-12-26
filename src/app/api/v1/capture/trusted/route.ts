import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  sealTrustedCaptureSession,
  verifyTrustedCaptureTimeline,
  type TrustedCaptureManifest,
} from "@/core/capture";

const sealSchema = z.object({
  mode: z.literal("seal"),
  deviceModel: z.string().min(1).max(120),
  deviceOs: z.string().min(1).max(80),
  attestationLevel: z
    .enum(["SOFTWARE_ATTESTATION", "HARDWARE_BACKED_KEY"])
    .optional()
    .default("SOFTWARE_ATTESTATION"),
  segments: z
    .array(
      z.object({
        index: z.number().int().positive(),
        durationMs: z.number().int().positive(),
        timestampIso: z.string().min(1),
        content: z.string().min(1),
      })
    )
    .min(1)
    .max(200),
});

const verifySchema = z.object({
  mode: z.literal("verify"),
  manifest: z.unknown(),
  liveSegments: z
    .array(
      z.object({
        index: z.number().int().positive(),
        content: z.string(),
        durationMs: z.number().int().nonnegative().optional(),
      })
    )
    .max(200),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (body?.mode === "seal") {
      const parsed = sealSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "INVALID_REQUEST", details: parsed.error.flatten() },
          { status: 400 }
        );
      }
      const manifest = sealTrustedCaptureSession(parsed.data);
      return NextResponse.json(
        { status: "sealed", mode: "seal", manifest },
        { status: 201 }
      );
    }

    if (body?.mode === "verify") {
      const parsed = verifySchema.safeParse(body);
      if (!parsed.success || !body.manifest?.payload?.segments) {
        return NextResponse.json(
          { error: "INVALID_REQUEST", message: "Valid manifest and liveSegments required." },
          { status: 400 }
        );
      }
      const report = verifyTrustedCaptureTimeline(
        parsed.data.manifest as TrustedCaptureManifest,
        parsed.data.liveSegments
      );
      return NextResponse.json(
        { status: "verified", mode: "verify", report },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { error: "INVALID_REQUEST", message: "Set `mode` to `seal` or `verify`." },
      { status: 400 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "TRUSTED_CAPTURE_FAILED", message },
      { status: 400 }
    );
  }
}
