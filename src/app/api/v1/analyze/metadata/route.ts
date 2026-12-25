import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeBinaryMetadata } from "@/core/forensics";

const metadataSchema = z.object({
  fileBase64: z.string().min(6, "Provide base64-encoded binary file content."),
  declaredFormat: z.string().max(40).optional(),
  fileName: z.string().max(200).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = metadataSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const buf = Buffer.from(parsed.data.fileBase64, "base64");
    const inferredDeclared =
      parsed.data.declaredFormat ??
      parsed.data.fileName?.split(".").pop();

    const analysis = analyzeBinaryMetadata(buf, {
      declaredFormat: inferredDeclared,
    });

    return NextResponse.json(
      {
        status: "analyzed",
        fileName: parsed.data.fileName ?? null,
        ...analysis,
      },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "METADATA_ANALYSIS_FAILED", message },
      { status: 400 }
    );
  }
}
