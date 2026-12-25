import { NextResponse } from "next/server";
import { getAuthorityKeyPair } from "@/core/crypto";

export async function GET() {
  const keyPair = getAuthorityKeyPair();
  return NextResponse.json({
    service: "veritas-engine",
    version: "0.3.0",
    status: "operational",
    day: 3,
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
        ],
      },
      aiModels: { status: "scheduled_day_4" },
      trainingApi: { status: "scheduled_day_5" },
    },
    timestamp: new Date().toISOString(),
  });
}
