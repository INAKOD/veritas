import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET as healthGet } from "@/app/api/v1/health/route";
import { POST as liveFramePost } from "@/app/api/v1/analyze/live-frame/route";

function makePost(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makePaperMatrix(size = 32): number[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      const inDoc = x >= 4 && x <= size - 5 && y >= 4 && y <= size - 5;
      if (!inDoc) return 35;
      return y % 4 === 0 && x >= 7 && x <= size - 8 && x % 3 !== 0 ? 55 : 210;
    })
  );
}

function makeSpoofMatrix(size = 32): number[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) =>
      y < 6 && x < 26
        ? 252
        : Math.round(
            135 +
              85 *
                Math.sin((2 * Math.PI * x) / 4) *
                Math.cos((2 * Math.PI * y) / 4)
          )
    )
  );
}

describe("Veritas Day 3 — Live Vision API (/api/v1/analyze/live-frame)", () => {
  it("66. GET /api/v1/health reports Day 3 with visionLive active", async () => {
    const res = await healthGet();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.day).toBeGreaterThanOrEqual(3);
    expect(json.modules.visionLive.status).toBe("active");
    expect(json.modules.visionLive.algorithms).toContain("FFT-Moire-Anti-Spoofing");
  });

  it("67. POST /api/v1/analyze/live-frame returns REAL_DOCUMENT_LIKELY on crisp paper", async () => {
    const req = makePost("http://localhost/api/v1/analyze/live-frame", {
      pixelMatrix: makePaperMatrix(32),
      source: "webcam",
    });
    const res = await liveFramePost(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("scanned");
    expect(json.verdict).toBe("REAL_DOCUMENT_LIKELY");
    expect(json.isRealPaperLikely).toBe(true);
  });

  it("68. POST /api/v1/analyze/live-frame returns SCREEN_SPOOF_SUSPECTED on screen recapture", async () => {
    const req = makePost("http://localhost/api/v1/analyze/live-frame", {
      pixelMatrix: makeSpoofMatrix(32),
      source: "mobile",
    });
    const res = await liveFramePost(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.verdict).toBe("SCREEN_SPOOF_SUSPECTED");
    expect(json.spoofRiskScore).toBeGreaterThanOrEqual(50);
  });

  it("69. POST /api/v1/analyze/live-frame rejects invalid pixel values (> 255) with 400", async () => {
    const badMatrix = Array.from({ length: 8 }, () => Array(8).fill(999));
    const req = makePost("http://localhost/api/v1/analyze/live-frame", {
      pixelMatrix: badMatrix,
    });
    const res = await liveFramePost(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe("INVALID_REQUEST");
  });

  it("70. POST /api/v1/analyze/live-frame rejects missing pixelMatrix with 400", async () => {
    const req = makePost("http://localhost/api/v1/analyze/live-frame", {
      source: "webcam",
    });
    const res = await liveFramePost(req);
    expect(res.status).toBe(400);
  });

  it("71. POST /api/v1/analyze/live-frame returns consistent dHash for identical captures", async () => {
    const mat = makePaperMatrix(32);
    const r1 = await (
      await liveFramePost(
        makePost("http://localhost/api/v1/analyze/live-frame", {
          pixelMatrix: mat,
        })
      )
    ).json();
    const r2 = await (
      await liveFramePost(
        makePost("http://localhost/api/v1/analyze/live-frame", {
          pixelMatrix: mat,
        })
      )
    ).json();
    expect(r1.dHash).toBe(r2.dHash);
  });
});
