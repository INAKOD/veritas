import { NextResponse } from "next/server";
import { getAuthorityKeyPair } from "@/core/crypto";

export async function GET() {
  const keyPair = getAuthorityKeyPair();
  return NextResponse.json({
    service: "veritas-engine",
    version: "0.1.0",
    status: "operational",
    day: 1,
    modules: {
      cryptography: {
        status: "active",
        algorithms: ["SHA-256", "Ed25519", "Merkle-Tree-DomainSeparated"],
        authorityKeyId: keyPair.keyId,
      },
      forensics: { status: "scheduled_day_2" },
      visionLive: { status: "scheduled_day_3" },
      aiModels: { status: "scheduled_day_4" },
      trainingApi: { status: "scheduled_day_5" },
    },
    timestamp: new Date().toISOString(),
  });
}
