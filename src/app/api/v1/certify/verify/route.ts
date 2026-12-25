import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  verifyVeritasCertificate,
  type VeritasCertificate,
} from "@/core/crypto";

const verifyRequestSchema = z.object({
  certificate: z.object({
    payload: z.object({
      version: z.literal("veritas-cert-v1"),
      certificateId: z.string().min(1),
      issuedAt: z.string().min(1),
      title: z.string(),
      author: z.string(),
      contentType: z.string(),
      aiInvolvement: z.enum(["none", "assisted", "modified", "generated"]),
      aiModelsUsed: z.array(z.string()),
      aiNotes: z.string(),
      contentSha256: z.string().min(1),
      merkleRoot: z.string().min(1),
      fileCount: z.number().int().positive(),
      files: z.array(
        z.object({
          path: z.string().min(1),
          sha256: z.string().min(1),
          sizeBytes: z.number().optional(),
        })
      ),
      keyId: z.string().min(1),
    }),
    algorithm: z.literal("Ed25519"),
    signatureBase64: z.string().min(1),
    publicKeyPem: z.string().min(1),
  }),
  content: z.string().optional(),
  contentBase64: z.string().optional(),
  files: z
    .array(
      z.object({
        path: z.string().min(1),
        content: z.string(),
      })
    )
    .optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = verifyRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "INVALID_REQUEST",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const contentBuffer =
      data.contentBase64 !== undefined
        ? Buffer.from(data.contentBase64, "base64")
        : data.content;

    const result = verifyVeritasCertificate(
      data.certificate as VeritasCertificate,
      {
        content: contentBuffer,
        files: data.files,
      }
    );

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "VERIFICATION_FAILED", message },
      { status: 400 }
    );
  }
}
