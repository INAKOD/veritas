import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET as healthGet } from "@/app/api/v1/health/route";
import { POST as analyzeTextPost } from "@/app/api/v1/analyze/text/route";
import { POST as analyzeForensicsPost } from "@/app/api/v1/analyze/forensics/route";
import { computeDHash } from "@/core/forensics";

function makePost(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Veritas Day 2 — Forensic API Endpoints (/api/v1/analyze/*)", () => {
  it("46. GET /api/v1/health reports Day 2 with active forensics module", async () => {
    const res = await healthGet();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.day).toBeGreaterThanOrEqual(2);
    expect(json.modules.forensics.status).toBe("active");
    expect(json.modules.forensics.algorithms).toContain("FFT-2D-Cooley-Tukey");
  });

  it("47. POST /api/v1/analyze/text returns text forensics, Benford audit, and trust report", async () => {
    const naturalNumbers = Array.from({ length: 30 }, (_, i) =>
      Math.round(Math.pow(1.12, i + 1) * 10)
    );
    const req = makePost("http://localhost/api/v1/analyze/text", {
      text: "Rapport trimestriel authentique ! Voici les ventes détaillées par agence, vérifiées sur pièces comptables originales. Rien n'a été retouché.",
      numbers: naturalNumbers,
    });

    const res = await analyzeTextPost(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("analyzed");
    expect(json.textForensics.charEntropy).toBeGreaterThan(0);
    expect(json.benford.sufficientSample).toBe(true);
    expect(json.trustReport.trustScore).toBeGreaterThanOrEqual(0);
  });

  it("48. POST /api/v1/analyze/text rejects too-short text with 400", async () => {
    const req = makePost("http://localhost/api/v1/analyze/text", {
      text: "court",
    });
    const res = await analyzeTextPost(req);
    expect(res.status).toBe(400);
  });

  it("49. POST /api/v1/analyze/forensics runs FFT 2D, ELA heatmap, dHash & similarity", async () => {
    const matrix = Array.from({ length: 16 }, (_, y) =>
      Array.from({ length: 16 }, (_, x) => Math.round(((x + y) / 32) * 200 + 20))
    );
    const refHash = computeDHash(matrix);

    const req = makePost("http://localhost/api/v1/analyze/forensics", {
      pixelMatrix: matrix,
      blockSize: 4,
      referenceDHash: refHash,
    });

    const res = await analyzeForensicsPost(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.fft.size).toBe(16);
    expect(json.ela.heatmap).toHaveLength(4);
    expect(json.dHash).toBe(refHash);
    expect(json.perceptualMatch.hammingDistance).toBe(0);
    expect(json.perceptualMatch.verdict).toBe("IDENTICAL_OR_NEAR_DUPLICATE");
  });

  it("50. POST /api/v1/analyze/forensics catches fabricated Benford numbers", async () => {
    const fakeInvoiceAmounts = Array.from({ length: 40 }, (_, i) => 900 + i);
    const req = makePost("http://localhost/api/v1/analyze/forensics", {
      numbers: fakeInvoiceAmounts,
    });

    const res = await analyzeForensicsPost(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.benford.conformity).toBe("NON_CONFORMITY");
    expect(json.trustReport.verdict).toBe("CRITICAL_ALERT");
  });

  it("51. POST /api/v1/analyze/forensics rejects empty request body with 400", async () => {
    const req = makePost("http://localhost/api/v1/analyze/forensics", {});
    const res = await analyzeForensicsPost(req);
    expect(res.status).toBe(400);
  });
});
