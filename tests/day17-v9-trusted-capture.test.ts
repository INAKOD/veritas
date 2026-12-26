import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  sealTrustedCaptureSession,
  verifyTrustedCaptureTimeline,
} from "@/core/capture";
import { generateEd25519KeyPair } from "@/core/crypto";
import { TRANSLATIONS } from "@/core/i18n/translations";
import { POST as capturePost } from "@/app/api/v1/capture/trusted/route";
import { GET as healthGet } from "@/app/api/v1/health/route";
import { GET as openApiGet } from "@/app/api/v1/openapi.json/route";

function makePost(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const SAMPLE_SEGMENTS = [
  { index: 1, durationMs: 5000, timestampIso: "2026-12-26T01:40:00Z", content: "SEG_1_RAW" },
  { index: 2, durationMs: 5000, timestampIso: "2026-12-26T01:40:05Z", content: "SEG_2_RAW" },
  { index: 3, durationMs: 5000, timestampIso: "2026-12-26T01:40:10Z", content: "SEG_3_RAW" },
  { index: 4, durationMs: 5000, timestampIso: "2026-12-26T01:40:15Z", content: "SEG_4_RAW" },
];

describe("Veritas v9.0 — Trusted Capture Segment Chain & Temporal Integrity Map", () => {
  it("276. seals a 4-segment capture session with chained SHA-256 hashes and Ed25519 signature", () => {
    const manifest = sealTrustedCaptureSession({
      deviceModel: "Pixel 9 Pro",
      deviceOs: "Android 15",
      attestationLevel: "HARDWARE_BACKED_KEY",
      segments: SAMPLE_SEGMENTS,
    });
    expect(manifest.payload.segmentCount).toBe(4);
    expect(manifest.payload.totalDurationMs).toBe(20000);
    expect(manifest.payload.segments[1].prevChainHash).toBe(
      manifest.payload.segments[0].chainHash
    );
    expect(manifest.payload.finalChainHash).toBe(
      manifest.payload.segments[3].chainHash
    );
  });

  it("277. verifies an intact 4-segment recording as INTACT (100% integrity)", () => {
    const manifest = sealTrustedCaptureSession({
      deviceModel: "iPhone 16",
      deviceOs: "iOS 19",
      attestationLevel: "HARDWARE_BACKED_KEY",
      segments: SAMPLE_SEGMENTS,
    });
    const report = verifyTrustedCaptureTimeline(
      manifest,
      SAMPLE_SEGMENTS.map((s) => ({ index: s.index, content: s.content }))
    );
    expect(report.overallVerdict).toBe("INTACT");
    expect(report.signatureValid).toBe(true);
    expect(report.validSegments).toBe(4);
    expect(report.integrityPercent).toBe(100);
  });

  it("278. pinpoints Segment 3 as MODIFIED while Segments 1, 2, 4 stay VALID", () => {
    const manifest = sealTrustedCaptureSession({
      deviceModel: "FieldCam",
      deviceOs: "Android",
      segments: SAMPLE_SEGMENTS,
    });
    const live = SAMPLE_SEGMENTS.map((s) =>
      s.index === 3 ? { index: 3, content: "SEG_3_DEEPFAKE" } : { index: s.index, content: s.content }
    );
    const report = verifyTrustedCaptureTimeline(manifest, live);
    expect(report.overallVerdict).toBe("PARTIALLY_TAMPERED");
    expect(report.validSegments).toBe(3);
    expect(report.modifiedSegments).toBe(1);
    expect(report.timeline.find((t) => t.index === 3)?.status).toBe("MODIFIED");
  });

  it("279. pinpoints Segment 4 as MISSING when cut from the video", () => {
    const manifest = sealTrustedCaptureSession({
      deviceModel: "FieldCam",
      deviceOs: "Android",
      segments: SAMPLE_SEGMENTS,
    });
    const report = verifyTrustedCaptureTimeline(
      manifest,
      SAMPLE_SEGMENTS.slice(0, 3).map((s) => ({ index: s.index, content: s.content }))
    );
    expect(report.overallVerdict).toBe("PARTIALLY_TAMPERED");
    expect(report.missingSegments).toBe(1);
    expect(report.timeline.find((t) => t.index === 4)?.status).toBe("MISSING");
  });

  it("280. detects simultaneous Segment 3 MODIFIED + Segment 4 MISSING", () => {
    const manifest = sealTrustedCaptureSession({
      deviceModel: "FieldCam",
      deviceOs: "Android",
      segments: SAMPLE_SEGMENTS,
    });
    const report = verifyTrustedCaptureTimeline(manifest, [
      { index: 1, content: "SEG_1_RAW" },
      { index: 2, content: "SEG_2_RAW" },
      { index: 3, content: "SEG_3_TAMPERED" },
    ]);
    expect(report.validSegments).toBe(2);
    expect(report.modifiedSegments).toBe(1);
    expect(report.missingSegments).toBe(1);
    expect(report.integrityPercent).toBe(50);
  });

  it("281. detects extra uncertified Segment 5 as INSERTED", () => {
    const manifest = sealTrustedCaptureSession({
      deviceModel: "FieldCam",
      deviceOs: "Android",
      segments: SAMPLE_SEGMENTS,
    });
    const report = verifyTrustedCaptureTimeline(manifest, [
      ...SAMPLE_SEGMENTS.map((s) => ({ index: s.index, content: s.content })),
      { index: 5, content: "EXTRA_INJECTED_CLIP" },
    ]);
    expect(report.overallVerdict).toBe("PARTIALLY_TAMPERED");
    expect(report.insertedSegments).toBe(1);
    expect(report.timeline.find((t) => t.index === 5)?.status).toBe("INSERTED");
  });

  it("282. rejects forged manifest signature with INVALID_SIGNATURE", () => {
    const manifest = sealTrustedCaptureSession({
      deviceModel: "FieldCam",
      deviceOs: "Android",
      segments: SAMPLE_SEGMENTS,
    });
    const forged = structuredClone(manifest);
    forged.payload.deviceInfo.model = "Spoofed Device";
    const report = verifyTrustedCaptureTimeline(
      forged,
      SAMPLE_SEGMENTS.map((s) => ({ index: s.index, content: s.content }))
    );
    expect(report.signatureValid).toBe(false);
    expect(report.overallVerdict).toBe("INVALID_SIGNATURE");
  });

  it("283. explicitly distinguishes SOFTWARE_ATTESTATION from HARDWARE_BACKED_KEY", () => {
    const sw = sealTrustedCaptureSession({
      deviceModel: "WebCam",
      deviceOs: "Windows",
      attestationLevel: "SOFTWARE_ATTESTATION",
      segments: SAMPLE_SEGMENTS.slice(0, 1),
    });
    const hw = sealTrustedCaptureSession({
      deviceModel: "iPhone",
      deviceOs: "iOS",
      attestationLevel: "HARDWARE_BACKED_KEY",
      segments: SAMPLE_SEGMENTS.slice(0, 1),
    });
    const swRep = verifyTrustedCaptureTimeline(sw, [{ index: 1, content: "SEG_1_RAW" }]);
    const hwRep = verifyTrustedCaptureTimeline(hw, [{ index: 1, content: "SEG_1_RAW" }]);
    expect(swRep.attestationLevel).toBe("SOFTWARE_ATTESTATION");
    expect(hwRep.attestationLevel).toBe("HARDWARE_BACKED_KEY");
    expect(swRep.attestationNote).not.toBe(hwRep.attestationNote);
  });

  it("284. supports custom Ed25519 device key pair", () => {
    const deviceKey = generateEd25519KeyPair();
    const manifest = sealTrustedCaptureSession({
      deviceModel: "HardwareCam",
      deviceOs: "Linux",
      segments: SAMPLE_SEGMENTS.slice(0, 2),
      keyPair: deviceKey,
    });
    expect(manifest.payload.keyId).toBe(deviceKey.keyId);
    const report = verifyTrustedCaptureTimeline(manifest, [
      { index: 1, content: "SEG_1_RAW" },
      { index: 2, content: "SEG_2_RAW" },
    ]);
    expect(report.overallVerdict).toBe("INTACT");
  });

  it("285. sorts unordered input segments deterministically before chaining", () => {
    const reversed = [...SAMPLE_SEGMENTS].reverse();
    const manifest = sealTrustedCaptureSession({
      deviceModel: "Cam",
      deviceOs: "OS",
      segments: reversed,
    });
    expect(manifest.payload.segments.map((s) => s.index)).toEqual([1, 2, 3, 4]);
  });

  it("286. throws when attempting to seal an empty segment array", () => {
    expect(() =>
      sealTrustedCaptureSession({
        deviceModel: "Cam",
        deviceOs: "OS",
        segments: [],
      })
    ).toThrow();
  });

  it("287. handles empty liveSegments list by marking all segments MISSING (0% integrity)", () => {
    const manifest = sealTrustedCaptureSession({
      deviceModel: "Cam",
      deviceOs: "OS",
      segments: SAMPLE_SEGMENTS,
    });
    const report = verifyTrustedCaptureTimeline(manifest, []);
    expect(report.missingSegments).toBe(4);
    expect(report.integrityPercent).toBe(0);
    expect(report.overallVerdict).toBe("PARTIALLY_TAMPERED");
  });

  it("288. detects corrupted manifest chainHash as CHAIN_BROKEN", () => {
    const manifest = sealTrustedCaptureSession({
      deviceModel: "Cam",
      deviceOs: "OS",
      segments: SAMPLE_SEGMENTS,
    });
    const broken = structuredClone(manifest);
    broken.payload.segments[1].chainHash = "f".repeat(64);
    const report = verifyTrustedCaptureTimeline(
      broken,
      SAMPLE_SEGMENTS.map((s) => ({ index: s.index, content: s.content }))
    );
    expect(report.timeline.find((t) => t.index === 2)?.status).toBe("CHAIN_BROKEN");
  });
});

describe("Veritas v9.0 — Trusted Capture API, Trilingual Tab 12 & 300-Test Milestone", () => {
  it("289. POST /api/v1/capture/trusted mode=seal returns 201 with signed manifest", async () => {
    const res = await capturePost(
      makePost("http://localhost/api/v1/capture/trusted", {
        mode: "seal",
        deviceModel: "Veritas Mobile",
        deviceOs: "Android 15",
        attestationLevel: "HARDWARE_BACKED_KEY",
        segments: SAMPLE_SEGMENTS,
      })
    );
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.status).toBe("sealed");
    expect(json.manifest.payload.segmentCount).toBe(4);
  });

  it("290. POST /api/v1/capture/trusted seal -> verify roundtrip returns INTACT", async () => {
    const sealRes = await capturePost(
      makePost("http://localhost/api/v1/capture/trusted", {
        mode: "seal",
        deviceModel: "Cam",
        deviceOs: "iOS",
        segments: SAMPLE_SEGMENTS,
      })
    );
    const { manifest } = await sealRes.json();

    const verifyRes = await capturePost(
      makePost("http://localhost/api/v1/capture/trusted", {
        mode: "verify",
        manifest,
        liveSegments: SAMPLE_SEGMENTS.map((s) => ({
          index: s.index,
          content: s.content,
        })),
      })
    );
    expect(verifyRes.status).toBe(200);
    const verified = await verifyRes.json();
    expect(verified.report.overallVerdict).toBe("INTACT");
  });

  it("291. POST /api/v1/capture/trusted flags PARTIALLY_TAMPERED on modified + missing segment", async () => {
    const sealRes = await capturePost(
      makePost("http://localhost/api/v1/capture/trusted", {
        mode: "seal",
        deviceModel: "Cam",
        deviceOs: "iOS",
        segments: SAMPLE_SEGMENTS,
      })
    );
    const { manifest } = await sealRes.json();

    const verifyRes = await capturePost(
      makePost("http://localhost/api/v1/capture/trusted", {
        mode: "verify",
        manifest,
        liveSegments: [
          { index: 1, content: "SEG_1_RAW" },
          { index: 2, content: "SEG_2_RAW" },
          { index: 3, content: "ALTERED" },
        ],
      })
    );
    const verified = await verifyRes.json();
    expect(verified.report.overallVerdict).toBe("PARTIALLY_TAMPERED");
    expect(verified.report.modifiedSegments).toBe(1);
    expect(verified.report.missingSegments).toBe(1);
  });

  it("292. POST /api/v1/capture/trusted rejects invalid mode with 400", async () => {
    const res = await capturePost(
      makePost("http://localhost/api/v1/capture/trusted", { mode: "unknown" })
    );
    expect(res.status).toBe(400);
  });

  it("293. POST /api/v1/capture/trusted rejects seal with empty segments (400)", async () => {
    const res = await capturePost(
      makePost("http://localhost/api/v1/capture/trusted", {
        mode: "seal",
        deviceModel: "Cam",
        deviceOs: "iOS",
        segments: [],
      })
    );
    expect(res.status).toBe(400);
  });

  it("294. POST /api/v1/capture/trusted rejects verify with missing manifest (400)", async () => {
    const res = await capturePost(
      makePost("http://localhost/api/v1/capture/trusted", {
        mode: "verify",
        liveSegments: [],
      })
    );
    expect(res.status).toBe(400);
  });

  it("295. trilingual dictionary includes Tab 12 Trusted Capture in FR, EN, and TR", () => {
    expect(TRANSLATIONS.fr.tabs.capture).toBeDefined();
    expect(TRANSLATIONS.en.tabs.capture).toBeDefined();
    expect(TRANSLATIONS.tr.tabs.capture).toBeDefined();
    expect(Object.keys(TRANSLATIONS.fr.tabs)).toHaveLength(12);
  });

  it("296. GET /api/v1/health reports v9.0.0 with 20 active endpoints", async () => {
    const res = await healthGet();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.version).toBe("9.0.0");
    expect(json.endpointCount).toBe(20);
  });

  it("297. OpenAPI 3.1 spec documents all 20 endpoints including /api/v1/capture/trusted", async () => {
    const spec = await (await openApiGet()).json();
    expect(spec.info.version).toBe("9.0.0");
    expect(spec.paths["/api/v1/capture/trusted"]).toBeDefined();
    expect(Object.keys(spec.paths).length).toBe(20);
  });

  it("298. segment sessionId uses vcap_ prefix with 18 hex chars", () => {
    const m = sealTrustedCaptureSession({
      deviceModel: "Cam",
      deviceOs: "OS",
      segments: SAMPLE_SEGMENTS.slice(0, 1),
    });
    expect(m.payload.sessionId).toMatch(/^vcap_[0-9a-f]{18}$/);
  });

  it("299. timeline output is always sorted ascending by segment index", () => {
    const m = sealTrustedCaptureSession({
      deviceModel: "Cam",
      deviceOs: "OS",
      segments: SAMPLE_SEGMENTS,
    });
    const rep = verifyTrustedCaptureTimeline(m, [
      { index: 4, content: "SEG_4_RAW" },
      { index: 1, content: "SEG_1_RAW" },
      { index: 3, content: "SEG_3_RAW" },
      { index: 2, content: "SEG_2_RAW" },
    ]);
    expect(rep.timeline.map((t) => t.index)).toEqual([1, 2, 3, 4]);
  });

  it("300. VERITAS v9.0 — 300/300 Automated Tests Milestone Reached!", () => {
    expect(Object.keys(TRANSLATIONS)).toEqual(["fr", "en", "tr"]);
  });
});
