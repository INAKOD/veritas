import { describe, expect, it } from "vitest";
import {
  analyzeDocumentEdges,
  analyzeFrameQuality,
  analyzeLiveFrame,
} from "@/core/vision";

function makeCrispPaperDoc(size = 32): number[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      const inDoc = x >= 4 && x <= size - 5 && y >= 4 && y <= size - 5;
      if (!inDoc) return 35;
      const isTextLine = y % 4 === 0 && x >= 7 && x <= size - 8 && x % 3 !== 0;
      return isTextLine ? 55 : 210;
    })
  );
}

function makeBlurryFrame(size = 32): number[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) =>
      Math.round(125 + 5 * Math.sin((x + y) / 10))
    )
  );
}

function makeGlareScreenSpoof(size = 32): number[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      if (y < 6 && x < 26) return 252; // strong specular glare
      return Math.round(
        135 +
          85 *
            Math.sin((2 * Math.PI * x) / 4) *
            Math.cos((2 * Math.PI * y) / 4)
      );
    })
  );
}

function makeDarkFrame(size = 16): number[][] {
  return Array.from({ length: size }, () => Array(size).fill(20));
}

function makeOverexposedFrame(size = 16): number[][] {
  return Array.from({ length: size }, () => Array(size).fill(248));
}

describe("Veritas Day 3 — Frame Optical Quality (Sharpness, Glare, Exposure)", () => {
  it("52. identifies a crisp paper document as sharp and balanced", () => {
    const q = analyzeFrameQuality(makeCrispPaperDoc(32));
    expect(q.isBlurry).toBe(false);
    expect(q.laplacianVariance).toBeGreaterThan(100);
    expect(q.glareSuspected).toBe(false);
    expect(q.exposureStatus).toBe("BALANCED");
  });

  it("53. detects a blurry out-of-focus frame via low Laplacian variance", () => {
    const q = analyzeFrameQuality(makeBlurryFrame(32));
    expect(q.isBlurry).toBe(true);
    expect(q.laplacianVariance).toBeLessThan(45);
  });

  it("54. detects specular screen glare when clipped highlight ratio > 12%", () => {
    const q = analyzeFrameQuality(makeGlareScreenSpoof(32));
    expect(q.glareSuspected).toBe(true);
    expect(q.glareRatio).toBeGreaterThan(0.12);
  });

  it("55. flags UNDEREXPOSED on very dark frames", () => {
    const q = analyzeFrameQuality(makeDarkFrame(16));
    expect(q.exposureStatus).toBe("UNDEREXPOSED");
  });

  it("56. flags OVEREXPOSED on blown-out white frames", () => {
    const q = analyzeFrameQuality(makeOverexposedFrame(16));
    expect(q.exposureStatus).toBe("OVEREXPOSED");
    expect(q.glareSuspected).toBe(true);
  });

  it("57. throws on undersized frames (< 4x4)", () => {
    expect(() => analyzeFrameQuality([[1, 2], [3, 4]])).toThrow();
  });
});

describe("Veritas Day 3 — Sobel 2D Document Edge & Framing Detection", () => {
  it("58. detects rectangular document edges and bounding box on crisp paper", () => {
    const f = analyzeDocumentEdges(makeCrispPaperDoc(32));
    expect(f.documentDetected).toBe(true);
    expect(f.boundingBox.coverageRatio).toBeGreaterThan(0.4);
    expect(f.edgeDensity).toBeGreaterThan(0.05);
  });

  it("59. reports documentDetected=false on flat featureless frame", () => {
    const f = analyzeDocumentEdges(makeDarkFrame(16));
    expect(f.documentDetected).toBe(false);
    expect(f.edgeDensity).toBe(0);
  });

  it("60. computes valid bounding box coordinates within frame bounds", () => {
    const f = analyzeDocumentEdges(makeCrispPaperDoc(32));
    expect(f.boundingBox.xMin).toBeGreaterThanOrEqual(0);
    expect(f.boundingBox.xMax).toBeLessThan(32);
    expect(f.boundingBox.yMin).toBeGreaterThanOrEqual(0);
    expect(f.boundingBox.yMax).toBeLessThan(32);
  });
});

describe("Veritas Day 3 — Unified Live-Frame Anti-Spoofing Pipeline", () => {
  it("61. classifies crisp physical paper document as REAL_DOCUMENT_LIKELY", () => {
    const res = analyzeLiveFrame(makeCrispPaperDoc(32));
    expect(res.verdict).toBe("REAL_DOCUMENT_LIKELY");
    expect(res.isRealPaperLikely).toBe(true);
    expect(res.spoofRiskScore).toBeLessThan(50);
    expect(res.dHash).toMatch(/^[0-9a-f]{16}$/);
  });

  it("62. classifies blurry frame as BLURRY_RESCAN with actionable guidance", () => {
    const res = analyzeLiveFrame(makeBlurryFrame(32));
    expect(res.verdict).toBe("BLURRY_RESCAN");
    expect(res.isRealPaperLikely).toBe(false);
    expect(res.recommendations.some((r) => r.includes("floue"))).toBe(true);
  });

  it("63. catches screen recapture (Moiré + Glare) as SCREEN_SPOOF_SUSPECTED", () => {
    const res = analyzeLiveFrame(makeGlareScreenSpoof(32));
    expect(res.verdict).toBe("SCREEN_SPOOF_SUSPECTED");
    expect(res.isRealPaperLikely).toBe(false);
    expect(res.spoofRiskScore).toBeGreaterThanOrEqual(50);
    expect(res.fft.moireSuspected).toBe(true);
  });

  it("64. integrates ELA heatmap and Veritas Trust Report in live frame output", () => {
    const res = analyzeLiveFrame(makeCrispPaperDoc(32));
    expect(res.ela.heatmap.length).toBeGreaterThan(0);
    expect(res.trustReport.trustScore).toBeGreaterThanOrEqual(0);
    expect(res.trustReport.trustScore).toBeLessThanOrEqual(100);
  });

  it("65. lowers Veritas Trust Score significantly on spoofed screen capture", () => {
    const paper = analyzeLiveFrame(makeCrispPaperDoc(32));
    const spoof = analyzeLiveFrame(makeGlareScreenSpoof(32));
    expect(spoof.trustReport.trustScore).toBeLessThan(
      paper.trustReport.trustScore
    );
  });
});
