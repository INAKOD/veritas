import { NextResponse } from "next/server";
import { getAuthorityKeyPair } from "@/core/crypto";

export async function GET() {
  const keyPair = getAuthorityKeyPair();
  return NextResponse.json({
    service: "veritas-engine",
    version: "5.0.0",
    status: "operational",
    day: 13,
    endpointCount: 16,
    openApiSpec: "/api/v1/openapi.json",
    modules: {
      cryptography: {
        status: "active",
        algorithms: ["SHA-256", "Ed25519", "Merkle-Tree-DomainSeparated"],
        authorityKeyId: keyPair.keyId,
      },
      forensics: {
        status: "active",
        algorithms: [
          "FFT-2D-Cooley-Tukey",
          "ELA-SRM-Laplacian-Heatmap",
          "Benford-Law-Chi2-MAD-KL",
          "Shannon-Entropy-Burstiness",
          "dHash-64bit-Hamming",
          "Binary-Metadata-PDF-PNG-JPEG-C2PA",
          "Veritas-Trust-Score-v1",
        ],
      },
      visionLive: {
        status: "active",
        algorithms: [
          "Laplacian-Variance-Sharpness",
          "Specular-Glare-Detector",
          "Sobel-2D-Document-Framing",
          "FFT-Moire-Anti-Spoofing",
          "Browser-Tesseract-OCR",
        ],
      },
      aiModels: {
        status: "active",
        algorithms: [
          "Veritas-Meta-Classifier-L2-Logistic",
          "Claim-Fact-NLI-Coherence",
        ],
      },
      trainingApi: {
        status: "active",
        endpoints: [
          "/api/v1/datasets",
          "/api/v1/training/train",
          "/api/v1/analyze/claim",
          "/api/v1/analyze/metadata",
          "/api/v1/certify/project",
          "/api/v1/benchmark/run",
          "/api/v1/openapi.json",
        ],
      },
    },
    timestamp: new Date().toISOString(),
  });
}
