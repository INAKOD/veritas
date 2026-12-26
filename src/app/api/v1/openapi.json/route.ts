import { NextResponse } from "next/server";

export async function GET() {
  const spec = {
    openapi: "3.1.0",
    info: {
      title: "Veritas — AI Provenance, Forensics & Certification API",
      version: "9.0.0",
      description:
        "Complete REST API for cryptographic document/project certification (Ed25519, SHA-256, Merkle Trees, QR), mathematical forensics (FFT 2D, ELA, Benford, Entropy/Burstiness, dHash, Binary Metadata), Live Camera Anti-Spoofing, Claim NLI Verification, Trainable Meta-Model MLOps, and Adversarial Benchmarking.",
    },
    servers: [
      { url: "https://veritas-nine-theta.vercel.app", description: "Production (Vercel)" },
      { url: "http://localhost:3000", description: "Local Development" },
    ],
    paths: {
      "/api/v1/health": {
        get: { summary: "Engine status, active modules & Ed25519 key fingerprint", tags: ["System"] },
      },
      "/api/v1/openapi.json": {
        get: { summary: "OpenAPI 3.1 machine-readable specification", tags: ["System"] },
      },
      "/api/v1/certify/sign": {
        post: { summary: "Sign text/binary document with Ed25519, Merkle root & QR SVG", tags: ["Certification"] },
      },
      "/api/v1/certify/verify": {
        post: { summary: "Verify Veritas certificate signature and 1-byte content integrity", tags: ["Certification"] },
      },
      "/api/v1/certify/project": {
        post: { summary: "Seal multi-file project with Merkle inclusion proofs per file", tags: ["Certification"] },
      },
      "/api/v1/analyze/text": {
        post: { summary: "Shannon entropy, burstiness, TTR & Benford's law audit", tags: ["Forensics"] },
      },
      "/api/v1/analyze/forensics": {
        post: { summary: "2D FFT spectrum, ELA residual heatmap, dHash & Benford's law", tags: ["Forensics"] },
      },
      "/api/v1/analyze/metadata": {
        post: { summary: "Binary header, PDF incremental edits, AI generator & C2PA metadata audit", tags: ["Forensics"] },
      },
      "/api/v1/analyze/full-audit": {
        post: { summary: "Master orchestrator: runs all engines + Meta-Model + seals Ed25519 audit report", tags: ["Orchestrator"] },
      },
      "/api/v1/analyze/diff": {
        post: { summary: "Semantic, numeric & AI-rewrite provenance diff between two document versions", tags: ["Forensics"] },
      },
      "/api/v1/analyze/attribution": {
        post: { summary: "Multimodal AI attribution (Text/Image/Video/Audio/Code), Face-Swap forensics, separated conditional probabilities & 9-question report", tags: ["Attribution & Deepfake"] },
      },
      "/api/v1/continuity/benchmark": {
        get: { summary: "Run Phase 1 Continuity Engine 20-transformation lineage benchmark + 5 distractors & Veritas Robustness Index", tags: ["Continuity Engine"] },
        post: { summary: "Run 20-transformation lineage benchmark or compare two image matrices for VERIFIED_LINK vs INFERRED_LINEAGE", tags: ["Continuity Engine"] },
      },
      "/api/v1/evidence/investigate": {
        post: { summary: "Run Reality Consistency Engine, Unknown Pattern OOD Detector & Independent 3-Engine Dispute Protocol", tags: ["Evidence Intelligence"] },
      },
      "/api/v1/capture/trusted": {
        post: { summary: "Seal multi-segment capture hash-chain (Ed25519) & verify per-segment Temporal Integrity Map", tags: ["Trusted Capture"] },
      },
      "/api/v1/analyze/live-frame": {
        post: { summary: "Live camera focus (Laplacian), glare, Sobel framing & Moiré anti-spoofing", tags: ["Vision"] },
      },
      "/api/v1/analyze/claim": {
        post: { summary: "Verify factual claim against reference sources (numeric & negation NLI)", tags: ["AI & ML"] },
      },
      "/api/v1/datasets": {
        get: { summary: "Inspect active labeled training dataset", tags: ["MLOps"] },
        post: { summary: "Ingest new labeled samples, augment dataset, or reset", tags: ["MLOps"] },
      },
      "/api/v1/training/train": {
        post: { summary: "Train L2-regularized Veritas Meta-Model & promote to active model", tags: ["MLOps"] },
      },
      "/api/v1/training/model": {
        get: { summary: "Inspect active pre-trained Veritas Meta-Model weights, F1 & ROC-AUC", tags: ["MLOps"] },
      },
      "/api/v1/benchmark/run": {
        get: { summary: "Run 10-case live adversarial stress-test benchmark", tags: ["Benchmark"] },
        post: { summary: "Run 10-case live adversarial stress-test benchmark", tags: ["Benchmark"] },
      },
    },
  };

  return NextResponse.json(spec, { status: 200 });
}
