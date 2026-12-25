import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { analyzeBinaryMetadata } from "@/core/forensics";
import { POST as metadataPost } from "@/app/api/v1/analyze/metadata/route";
import { GET as openApiGet } from "@/app/api/v1/openapi.json/route";
import { GET as healthGet } from "@/app/api/v1/health/route";

function makePngWithText(extra: string): Buffer {
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from(extra, "latin1"),
  ]);
}

function makeJpegWithText(extra: string): Buffer {
  return Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff, 0xe1]),
    Buffer.from(extra, "latin1"),
  ]);
}

function makeWebpWithText(extra: string): Buffer {
  return Buffer.concat([
    Buffer.from("RIFF\x24\x00\x00\x00WEBP", "latin1"),
    Buffer.from(extra, "latin1"),
  ]);
}

function makePost(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Veritas v3.0 — Binary Metadata Forensics (PDF, PNG, JPEG, WebP, C2PA)", () => {
  it("126. identifies clean PNG magic bytes with CLEAN_METADATA verdict", () => {
    const res = analyzeBinaryMetadata(makePngWithText("IHDR clean image data"), {
      declaredFormat: "png",
    });
    expect(res.detectedFormat).toBe("PNG");
    expect(res.magicBytesValid).toBe(true);
    expect(res.verdict).toBe("CLEAN_METADATA");
    expect(res.metadataAnomalyScore).toBe(0);
  });

  it("127. identifies clean JPEG magic bytes", () => {
    const res = analyzeBinaryMetadata(makeJpegWithText("Exif camera raw"), {
      declaredFormat: "jpg",
    });
    expect(res.detectedFormat).toBe("JPEG");
    expect(res.magicBytesValid).toBe(true);
    expect(res.verdict).toBe("CLEAN_METADATA");
  });

  it("128. identifies clean WebP magic bytes", () => {
    const res = analyzeBinaryMetadata(makeWebpWithText("VP8L clean frame"), {
      declaredFormat: "webp",
    });
    expect(res.detectedFormat).toBe("WEBP");
    expect(res.magicBytesValid).toBe(true);
  });

  it("129. catches spoofed extension (PNG bytes disguised as PDF)", () => {
    const res = analyzeBinaryMetadata(makePngWithText("fake pdf"), {
      declaredFormat: "pdf",
    });
    expect(res.detectedFormat).toBe("PNG");
    expect(res.magicBytesValid).toBe(false);
    expect(res.verdict).toBe("SPOOFED_HEADER");
    expect(res.metadataAnomalyScore).toBeGreaterThanOrEqual(65);
  });

  it("130. flags unknown/corrupted binary headers as SPOOFED_HEADER", () => {
    const res = analyzeBinaryMetadata(Buffer.from("NOT_A_VALID_FILE_HEADER"));
    expect(res.detectedFormat).toBe("UNKNOWN");
    expect(res.magicBytesValid).toBe(false);
    expect(res.verdict).toBe("SPOOFED_HEADER");
  });

  it("131. parses clean PDF version and single %%EOF marker", () => {
    const pdf = Buffer.from(
      "%PDF-1.7\n1 0 obj << /Producer (Veritas Native) /CreationDate (D:20261225) /ModDate (D:20261225) >> endobj\n%%EOF",
      "latin1"
    );
    const res = analyzeBinaryMetadata(pdf, { declaredFormat: "pdf" });
    expect(res.detectedFormat).toBe("PDF");
    expect(res.pdfDetails?.version).toBe("1.7");
    expect(res.pdfDetails?.eofMarkerCount).toBe(1);
    expect(res.pdfDetails?.incrementalEditsDetected).toBe(false);
    expect(res.pdfDetails?.dateMismatch).toBe(false);
    expect(res.verdict).toBe("CLEAN_METADATA");
  });

  it("132. detects PDF incremental post-creation edits (multiple %%EOF markers)", () => {
    const pdf = Buffer.from(
      "%PDF-1.6\n1 0 obj << /Producer (Origin) >> endobj\n%%EOF\n2 0 obj << /Fake (true) >> endobj\n%%EOF",
      "latin1"
    );
    const res = analyzeBinaryMetadata(pdf, { declaredFormat: "pdf" });
    expect(res.pdfDetails?.eofMarkerCount).toBe(2);
    expect(res.pdfDetails?.incrementalEditsDetected).toBe(true);
    expect(res.verdict).toBe("EDITED_OR_AI_TRACES");
  });

  it("133. detects PDF CreationDate vs ModDate mismatch", () => {
    const pdf = Buffer.from(
      "%PDF-1.7\n<< /CreationDate (D:20250101) /ModDate (D:20261225) >>\n%%EOF",
      "latin1"
    );
    const res = analyzeBinaryMetadata(pdf);
    expect(res.pdfDetails?.dateMismatch).toBe(true);
  });

  it("134. detects Adobe Photoshop editing software signature in JPEG XMP", () => {
    const res = analyzeBinaryMetadata(
      makeJpegWithText("xmp:CreatorTool Adobe Photoshop 2026")
    );
    expect(res.softwareSignatures).toContain("Adobe Photoshop");
    expect(res.verdict).toBe("EDITED_OR_AI_TRACES");
  });

  it("135. detects Canva and GIMP editing signatures", () => {
    const res = analyzeBinaryMetadata(makePngWithText("Software: Canva / GIMP"));
    expect(res.softwareSignatures).toContain("Canva");
    expect(res.softwareSignatures).toContain("GIMP");
  });

  it("136. detects Stable Diffusion / Automatic1111 prompt parameters in PNG", () => {
    const res = analyzeBinaryMetadata(
      makePngWithText("tEXtparameters: Steps: 28, Sampler: DPM++ 2M, Negative prompt: bad hands")
    );
    expect(res.aiGeneratorSignatures).toContain("Stable Diffusion / Automatic1111");
    expect(res.metadataAnomalyScore).toBeGreaterThanOrEqual(55);
  });

  it("137. detects ComfyUI workflow JSON signature in PNG", () => {
    const res = analyzeBinaryMetadata(
      makePngWithText('tEXtprompt {"1":{"class_type":"KSampler"},"tool":"ComfyUI"}')
    );
    expect(res.aiGeneratorSignatures).toContain("ComfyUI");
  });

  it("138. detects Midjourney AI signature", () => {
    const res = analyzeBinaryMetadata(makePngWithText("Description: Midjourney v6 render"));
    expect(res.aiGeneratorSignatures).toContain("Midjourney");
  });

  it("139. detects Adobe Firefly AI signature", () => {
    const res = analyzeBinaryMetadata(makeJpegWithText("Generated by Adobe Firefly"));
    expect(res.aiGeneratorSignatures).toContain("Adobe Firefly");
  });

  it("140. detects Google Imagen / Gemini AI signature", () => {
    const res = analyzeBinaryMetadata(makePngWithText("Made with Google AI / Google Imagen"));
    expect(res.aiGeneratorSignatures).toContain("Google Imagen / Gemini");
  });

  it("141. detects C2PA / JUMBF Content Credentials provenance marker", () => {
    const res = analyzeBinaryMetadata(
      makeJpegWithText("jumb c2pa.actions contentauth signed")
    );
    expect(res.c2paMarkerPresent).toBe(true);
    expect(res.findings.some((f) => f.includes("C2PA"))).toBe(true);
  });

  it("142. throws on undersized buffer (< 4 bytes)", () => {
    expect(() => analyzeBinaryMetadata(Buffer.from([0x01, 0x02]))).toThrow();
  });
});

describe("Veritas v3.0 — Metadata API & OpenAPI 3.1 Specification", () => {
  it("143. POST /api/v1/analyze/metadata inspects base64 PDF and flags incremental edits", async () => {
    const pdfB64 = Buffer.from(
      "%PDF-1.7\n<< /Producer (iLovePDF) /CreationDate (D:20260101) /ModDate (D:20261225) >>\n%%EOF\n%%EOF",
      "latin1"
    ).toString("base64");
    const res = await metadataPost(
      makePost("http://localhost/api/v1/analyze/metadata", {
        fileBase64: pdfB64,
        fileName: "facture.pdf",
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.detectedFormat).toBe("PDF");
    expect(json.pdfDetails.incrementalEditsDetected).toBe(true);
    expect(json.softwareSignatures).toContain("iLovePDF / Smallpdf");
  });

  it("144. POST /api/v1/analyze/metadata infers declared format from fileName and catches spoofing", async () => {
    const pngB64 = makePngWithText("actually png").toString("base64");
    const res = await metadataPost(
      makePost("http://localhost/api/v1/analyze/metadata", {
        fileBase64: pngB64,
        fileName: "fake_document.pdf",
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.verdict).toBe("SPOOFED_HEADER");
    expect(json.magicBytesValid).toBe(false);
  });

  it("145. POST /api/v1/analyze/metadata rejects empty payload with 400", async () => {
    const res = await metadataPost(
      makePost("http://localhost/api/v1/analyze/metadata", {})
    );
    expect(res.status).toBe(400);
  });

  it("146. GET /api/v1/openapi.json returns valid OpenAPI 3.1.0 specification", async () => {
    const res = await openApiGet();
    expect(res.status).toBe(200);
    const spec = await res.json();
    expect(spec.openapi).toBe("3.1.0");
    expect(spec.info.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(Object.keys(spec.paths).length).toBeGreaterThanOrEqual(13);
  });

  it("147. OpenAPI spec documents certification, forensics, vision, MLOps & benchmark endpoints", async () => {
    const spec = await (await openApiGet()).json();
    expect(spec.paths["/api/v1/certify/sign"]).toBeDefined();
    expect(spec.paths["/api/v1/certify/project"]).toBeDefined();
    expect(spec.paths["/api/v1/analyze/metadata"]).toBeDefined();
    expect(spec.paths["/api/v1/analyze/live-frame"]).toBeDefined();
    expect(spec.paths["/api/v1/training/train"]).toBeDefined();
    expect(spec.paths["/api/v1/benchmark/run"]).toBeDefined();
  });

  it("148. GET /api/v1/health reports v3+ with >= 13 endpoints and openApiSpec path", async () => {
    const res = await healthGet();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.version).toMatch(/^[34]\.\d+\.\d+$/);
    expect(json.endpointCount).toBeGreaterThanOrEqual(13);
    expect(json.openApiSpec).toBe("/api/v1/openapi.json");
  });

  it("149. OpenAPI spec lists production Vercel URL https://veritas-nine-theta.vercel.app", async () => {
    const spec = await (await openApiGet()).json();
    expect(
      spec.servers.some((s: { url: string }) =>
        s.url.includes("veritas-nine-theta.vercel.app")
      )
    ).toBe(true);
  });

  it("150. POST /api/v1/analyze/metadata detects clean C2PA PNG via API", async () => {
    const c2paPng = makePngWithText("jumb c2pa.actions contentauth").toString(
      "base64"
    );
    const res = await metadataPost(
      makePost("http://localhost/api/v1/analyze/metadata", {
        fileBase64: c2paPng,
        fileName: "certified.png",
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.c2paMarkerPresent).toBe(true);
    expect(json.verdict).toBe("CLEAN_METADATA");
  });
});
