import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  buildMerkleTree,
  createVeritasCertificate,
  generateCertificateQrSvg,
  getMerkleProof,
  sha256,
} from "@/core/crypto";
import { analyzeTextForensics } from "@/core/forensics";

const projectAuditSchema = z.object({
  projectName: z.string().min(1).max(160),
  author: z.string().min(1).max(120),
  aiInvolvement: z.enum(["none", "assisted", "modified", "generated"]),
  aiModelsUsed: z.array(z.string().max(80)).optional().default([]),
  files: z
    .array(
      z.object({
        path: z.string().min(1).max(300),
        content: z.string().max(200_000),
      })
    )
    .min(1)
    .max(100),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = projectAuditSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { projectName, author, aiInvolvement, aiModelsUsed, files } =
      parsed.data;

    const certificate = createVeritasCertificate({
      title: projectName,
      author,
      contentType: "application/vnd.veritas.project-manifest+json",
      aiInvolvement,
      aiModelsUsed,
      files,
    });

    const merkleEntries = files.map((f) => ({
      path: f.path.replace(/\\/g, "/").trim(),
      sha256: sha256(f.content),
    }));
    const tree = buildMerkleTree(merkleEntries);

    const fileAudits = files.map((f) => {
      const normalized = f.path.replace(/\\/g, "/").trim();
      const textStats = analyzeTextForensics(f.content);
      return {
        path: normalized,
        sha256: sha256(f.content),
        bytes: Buffer.byteLength(f.content, "utf8"),
        aiLikelihoodScore: textStats.aiLikelihoodScore,
        charEntropy: textStats.charEntropy,
        merkleProof: getMerkleProof(tree, normalized),
      };
    });

    const avgAiLikelihood = Math.round(
      fileAudits.reduce((acc, a) => acc + a.aiLikelihoodScore, 0) /
        fileAudits.length
    );

    const qr = await generateCertificateQrSvg(certificate);

    return NextResponse.json(
      {
        status: "project_certified",
        projectName,
        merkleRoot: tree.root,
        fileCount: files.length,
        averageAiLikelihoodScore: avgAiLikelihood,
        certificate,
        fileAudits,
        qrSvg: qr.svg,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "PROJECT_AUDIT_FAILED", message },
      { status: 400 }
    );
  }
}
