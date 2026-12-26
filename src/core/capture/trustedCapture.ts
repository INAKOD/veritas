import crypto from "node:crypto";
import {
  canonicalJson,
  getAuthorityKeyPair,
  sha256,
  type VeritasKeyPair,
} from "@/core/crypto";

export type AttestationLevel = "SOFTWARE_ATTESTATION" | "HARDWARE_BACKED_KEY";

export interface CaptureSegmentInput {
  index: number;
  durationMs: number;
  timestampIso: string;
  content: string;
}

export interface SealedCaptureSegment {
  index: number;
  durationMs: number;
  timestampIso: string;
  contentSha256: string;
  prevChainHash: string;
  chainHash: string;
}

export interface TrustedCaptureManifestPayload {
  version: "veritas-capture-v1";
  sessionId: string;
  capturedAt: string;
  deviceInfo: {
    model: string;
    os: string;
    attestationLevel: AttestationLevel;
  };
  segmentCount: number;
  totalDurationMs: number;
  segments: SealedCaptureSegment[];
  finalChainHash: string;
  keyId: string;
}

export interface TrustedCaptureManifest {
  payload: TrustedCaptureManifestPayload;
  algorithm: "Ed25519";
  signatureBase64: string;
  publicKeyPem: string;
}

export type SegmentVerificationStatus =
  | "VALID"
  | "MODIFIED"
  | "MISSING"
  | "CHAIN_BROKEN"
  | "INSERTED";

export interface SegmentTimelineEntry {
  index: number;
  durationMs: number;
  status: SegmentVerificationStatus;
  detail: string;
}

export interface TemporalIntegrityReport {
  overallVerdict: "INTACT" | "PARTIALLY_TAMPERED" | "INVALID_SIGNATURE";
  signatureValid: boolean;
  attestationLevel: AttestationLevel;
  attestationNote: string;
  totalExpectedSegments: number;
  validSegments: number;
  modifiedSegments: number;
  missingSegments: number;
  insertedSegments: number;
  integrityPercent: number;
  timeline: SegmentTimelineEntry[];
}

const GENESIS_HASH = "0".repeat(64);

function computeSegmentChainHash(
  index: number,
  prevChainHash: string,
  timestampIso: string,
  contentSha256: string
): string {
  return sha256(`${index}:${prevChainHash}:${timestampIso}:${contentSha256}`);
}

/**
 * Seals a multi-segment video/audio capture session into a cryptographically
 * chained Ed25519 Trusted Capture Manifest.
 */
export function sealTrustedCaptureSession(params: {
  deviceModel: string;
  deviceOs: string;
  attestationLevel?: AttestationLevel;
  segments: CaptureSegmentInput[];
  keyPair?: VeritasKeyPair;
}): TrustedCaptureManifest {
  if (params.segments.length === 0) {
    throw new Error("Capture session requires at least 1 segment.");
  }

  const keyPair = params.keyPair ?? getAuthorityKeyPair();
  const attestationLevel = params.attestationLevel ?? "SOFTWARE_ATTESTATION";
  const ordered = [...params.segments].sort((a, b) => a.index - b.index);

  let prevHash = GENESIS_HASH;
  let totalDurationMs = 0;
  const sealed: SealedCaptureSegment[] = [];

  for (const seg of ordered) {
    const contentSha256 = sha256(seg.content);
    const chainHash = computeSegmentChainHash(
      seg.index,
      prevHash,
      seg.timestampIso,
      contentSha256
    );
    sealed.push({
      index: seg.index,
      durationMs: seg.durationMs,
      timestampIso: seg.timestampIso,
      contentSha256,
      prevChainHash: prevHash,
      chainHash,
    });
    prevHash = chainHash;
    totalDurationMs += seg.durationMs;
  }

  const capturedAt = new Date().toISOString();
  const sessionId = `vcap_${sha256(`${prevHash}:${capturedAt}`).slice(0, 18)}`;

  const payload: TrustedCaptureManifestPayload = {
    version: "veritas-capture-v1",
    sessionId,
    capturedAt,
    deviceInfo: {
      model: params.deviceModel.trim(),
      os: params.deviceOs.trim(),
      attestationLevel,
    },
    segmentCount: sealed.length,
    totalDurationMs,
    segments: sealed,
    finalChainHash: prevHash,
    keyId: keyPair.keyId,
  };

  const signature = crypto.sign(
    null,
    Buffer.from(canonicalJson(payload), "utf8"),
    keyPair.privateKeyPem
  );

  return {
    payload,
    algorithm: "Ed25519",
    signatureBase64: signature.toString("base64"),
    publicKeyPem: keyPair.publicKeyPem,
  };
}

/**
 * Independently verifies every segment of a capture session against its signed
 * manifest and produces a Temporal Integrity Map.
 */
export function verifyTrustedCaptureTimeline(
  manifest: TrustedCaptureManifest,
  liveSegments: Array<{ index: number; content: string; durationMs?: number }>
): TemporalIntegrityReport {
  let signatureValid = false;
  try {
    signatureValid = crypto.verify(
      null,
      Buffer.from(canonicalJson(manifest.payload), "utf8"),
      manifest.publicKeyPem,
      Buffer.from(manifest.signatureBase64, "base64")
    );
  } catch {
    signatureValid = false;
  }

  const liveByIndex = new Map<
    number,
    { index: number; content: string; durationMs?: number }
  >();
  for (const seg of liveSegments) {
    liveByIndex.set(seg.index, seg);
  }

  const timeline: SegmentTimelineEntry[] = [];
  let validSegments = 0;
  let modifiedSegments = 0;
  let missingSegments = 0;
  let insertedSegments = 0;

  let runningPrevHash = GENESIS_HASH;
  const expectedIndices = new Set<number>();

  for (const expected of manifest.payload.segments) {
    expectedIndices.add(expected.index);
    const live = liveByIndex.get(expected.index);

    if (!live) {
      missingSegments++;
      timeline.push({
        index: expected.index,
        durationMs: expected.durationMs,
        status: "MISSING",
        detail: `Segment ${expected.index} absent : coupure ou suppression détectée.`,
      });
      runningPrevHash = expected.chainHash;
      continue;
    }

    const liveSha = sha256(live.content);
    const contentOk = liveSha === expected.contentSha256;
    const expectedChain = computeSegmentChainHash(
      expected.index,
      runningPrevHash,
      expected.timestampIso,
      liveSha
    );
    const chainOk = expectedChain === expected.chainHash;

    if (contentOk && chainOk) {
      validSegments++;
      timeline.push({
        index: expected.index,
        durationMs: expected.durationMs,
        status: "VALID",
        detail: `Segment ${expected.index} intact : empreinte SHA-256 et chaînage valides.`,
      });
    } else if (!contentOk) {
      modifiedSegments++;
      timeline.push({
        index: expected.index,
        durationMs: expected.durationMs,
        status: "MODIFIED",
        detail: `Segment ${expected.index} modifié après capture (hash divergent).`,
      });
    } else {
      modifiedSegments++;
      timeline.push({
        index: expected.index,
        durationMs: expected.durationMs,
        status: "CHAIN_BROKEN",
        detail: `Segment ${expected.index} : rupture de la chaîne cryptographique.`,
      });
    }
    runningPrevHash = expected.chainHash;
  }

  // Detect extra uncertified inserted segments
  for (const live of liveSegments) {
    if (!expectedIndices.has(live.index)) {
      insertedSegments++;
      timeline.push({
        index: live.index,
        durationMs: live.durationMs ?? 0,
        status: "INSERTED",
        detail: `Segment ${live.index} inséré sans attestation dans le manifeste initial.`,
      });
    }
  }

  timeline.sort((a, b) => a.index - b.index);

  const totalExpected = manifest.payload.segments.length;
  const integrityPercent = Math.round(
    (validSegments / Math.max(1, totalExpected + insertedSegments)) * 100
  );

  let overallVerdict: TemporalIntegrityReport["overallVerdict"] = "INTACT";
  if (!signatureValid) {
    overallVerdict = "INVALID_SIGNATURE";
  } else if (
    modifiedSegments > 0 ||
    missingSegments > 0 ||
    insertedSegments > 0
  ) {
    overallVerdict = "PARTIALLY_TAMPERED";
  }

  const attestationLevel = manifest.payload.deviceInfo.attestationLevel;
  const attestationNote =
    attestationLevel === "HARDWARE_BACKED_KEY"
      ? "Attestation matérielle (Secure Enclave / StrongBox) : clé protégée au niveau matériel."
      : "Attestation logicielle uniquement (SOFTWARE_ATTESTATION) : ne garantit pas l'intégrité matérielle du capteur.";

  return {
    overallVerdict,
    signatureValid,
    attestationLevel,
    attestationNote,
    totalExpectedSegments: totalExpected,
    validSegments,
    modifiedSegments,
    missingSegments,
    insertedSegments,
    integrityPercent,
    timeline,
  };
}
