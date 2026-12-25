import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createVeritasCertificate,
  generateCertificateQrSvg,
} from "@/core/crypto";

const signRequestSchema = z
  .object({
    title: z.string().min(1, "Title is required").max(200),
    author: z.string().min(1, "Author is required").max(120),
    contentType: z.string().max(80).optional().default("text/plain"),
    aiInvolvement: z.enum(["none", "assisted", "modified", "generated"]),
    aiModelsUsed: z.array(z.string().max(80)).max(20).optional().default([]),
    aiNotes: z.string().max(1000).optional().default(""),
    content: z.string().optional(),
    contentBase64: z.string().optional(),
    files: z
      .array(
        z.object({
          path: z.string().min(1).max(300),
          content: z.string(),
        })
      )
      .max(200)
      .optional(),
  })
  .refine(
    (data) =>
      data.content !== undefined ||
      data.contentBase64 !== undefined ||
      (data.files && data.files.length > 0),
    {
      message: "Provide `content`, `contentBase64`, or a non-empty `files` array.",
    }
  );

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = signRequestSchema.safeParse(body);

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

    const certificate = createVeritasCertificate({
      title: data.title,
      author: data.author,
      contentType: data.contentType,
      aiInvolvement: data.aiInvolvement,
      aiModelsUsed: data.aiModelsUsed,
      aiNotes: data.aiNotes,
      content: contentBuffer,
      files: data.files,
    });

    const qr = await generateCertificateQrSvg(certificate);

    return NextResponse.json(
      {
        status: "certified",
        certificate,
        qrPayload: qr.qrPayload,
        qrSvg: qr.svg,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "CERTIFICATION_FAILED", message },
      { status: 400 }
    );
  }
}
