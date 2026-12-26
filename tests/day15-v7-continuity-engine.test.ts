import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  compareContentLineage,
  extractContentDna,
  generate20TransformedVersions,
  generate5UnrelatedDistractors,
  makeReferencePhotoMatrix,
  runContinuity20Benchmark,
} from "@/core/continuity";
import {
  GET as continuityGet,
  POST as continuityPost,
} from "@/app/api/v1/continuity/benchmark/route";
import { GET as healthGet } from "@/app/api/v1/health/route";
import { GET as openApiGet } from "@/app/api/v1/openapi.json/route";

function makePost(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Veritas v7.0 — Continuity Engine & 20-Transformation Lineage Benchmark", () => {
  const original = makeReferencePhotoMatrix(32);
  const variants = generate20TransformedVersions(original);
  const distractors = generate5UnrelatedDistractors(32);

  it("226. generates exactly 20 distinct controlled transformation variants", () => {
    expect(variants).toHaveLength(20);
    expect(variants[0].id).toBe("T01");
    expect(variants[19].id).toBe("T20");
  });

  it("227. generates 5 unrelated distractors for False Match Rate measurement", () => {
    expect(distractors).toHaveLength(5);
  });

  it("228. extracts complete multi-signature Content DNA (SHA-256, dHash, aHash, centralDHash, histogram16)", () => {
    const dna = extractContentDna(original);
    expect(dna.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(dna.dHash).toMatch(/^[0-9a-f]{16}$/);
    expect(dna.aHash).toMatch(/^[0-9a-f]{16}$/);
    expect(dna.centralDHash).toMatch(/^[0-9a-f]{16}$/);
    expect(dna.histogram16).toHaveLength(16);
  });

  it("229. assigns VERIFIED_LINK strictly to exact cryptographic copy (T01)", () => {
    const cmp = compareContentLineage(original, variants[0].matrix);
    expect(cmp.linkType).toBe("VERIFIED_LINK");
    expect(cmp.continuityScore).toBe(100);
    expect(cmp.estimatedTransformations).toContain("EXACT_CRYPTOGRAPHIC_COPY");
  });

  it("230. assigns INFERRED_LINEAGE (never VERIFIED_LINK) to brightness-shifted copy (T02)", () => {
    const cmp = compareContentLineage(original, variants[1].matrix);
    expect(cmp.linkType).toBe("INFERRED_LINEAGE");
    expect(cmp.continuityScore).toBeGreaterThanOrEqual(80);
  });

  it("231. recovers lineage under contrast shift (T04)", () => {
    const cmp = compareContentLineage(original, variants[3].matrix);
    expect(cmp.linkType).toBe("INFERRED_LINEAGE");
  });

  it("232. recovers lineage under gamma correction (T06)", () => {
    const cmp = compareContentLineage(original, variants[5].matrix);
    expect(cmp.linkType).toBe("INFERRED_LINEAGE");
  });

  it("233. recovers lineage under JPEG-like quantization (T07 & T08)", () => {
    expect(compareContentLineage(original, variants[6].matrix).linkType).toBe(
      "INFERRED_LINEAGE"
    );
    expect(compareContentLineage(original, variants[7].matrix).linkType).toBe(
      "INFERRED_LINEAGE"
    );
  });

  it("234. recovers lineage after 50% -> 100% downscale/upscale resampling (T09)", () => {
    expect(compareContentLineage(original, variants[8].matrix).linkType).toBe(
      "INFERRED_LINEAGE"
    );
  });

  it("235. recovers lineage after 3x3 blur (T10)", () => {
    expect(compareContentLineage(original, variants[9].matrix).linkType).toBe(
      "INFERRED_LINEAGE"
    );
  });

  it("236. recovers lineage under additive sensor noise (T12)", () => {
    expect(compareContentLineage(original, variants[11].matrix).linkType).toBe(
      "INFERRED_LINEAGE"
    );
  });

  it("237. recovers lineage under 10% border crop via centralDHash (T14)", () => {
    const cmp = compareContentLineage(original, variants[13].matrix);
    expect(cmp.linkType).toBe("INFERRED_LINEAGE");
  });

  it("238. recovers lineage under localized Photoshop splice (T17) and infers retouch", () => {
    const cmp = compareContentLineage(original, variants[16].matrix);
    expect(cmp.linkType).toBe("INFERRED_LINEAGE");
    expect(cmp.estimatedTransformations).toContain("LOCAL_SPLICE_OR_AI_RETOUCH");
  });

  it("239. recovers lineage under screen Moiré recapture (T18)", () => {
    const cmp = compareContentLineage(original, variants[17].matrix);
    expect(cmp.linkType).toBe("INFERRED_LINEAGE");
  });

  it("240. recovers lineage on multi-step chained transform (Brightness + Noise + JPEG, T19)", () => {
    const cmp = compareContentLineage(original, variants[18].matrix);
    expect(cmp.linkType).toBe("INFERRED_LINEAGE");
  });

  it("241. achieves >= 75% recovery rate across all 20 real transformations", () => {
    const report = runContinuity20Benchmark(original);
    expect(report.transformedTotal).toBe(20);
    expect(report.recoveryRatePercent).toBeGreaterThanOrEqual(75);
  });

  it("242. achieves 0% False Match Rate across all 5 unrelated distractors", () => {
    const report = runContinuity20Benchmark(original);
    expect(report.distractorTotal).toBe(5);
    expect(report.falseMatches).toBe(0);
    expect(report.falseMatchRatePercent).toBe(0);
  });

  it("243. computes high Veritas Robustness Index (>= 75 / 100)", () => {
    const report = runContinuity20Benchmark(original);
    expect(report.veritasRobustnessIndex).toBeGreaterThanOrEqual(75);
  });

  it("244. constructs Veritas Lineage Graph with root node and typed edges", () => {
    const report = runContinuity20Benchmark(original);
    expect(report.lineageGraph.rootNode.id).toBe("SRC_ORIGINAL");
    expect(report.lineageGraph.edges.length).toBe(report.recoveredLineages);
    expect(
      report.lineageGraph.edges.some((e) => e.linkType === "VERIFIED_LINK")
    ).toBe(true);
    expect(
      report.lineageGraph.edges.some((e) => e.linkType === "INFERRED_LINEAGE")
    ).toBe(true);
  });
});

describe("Veritas v7.0 — Continuity API & 250-Test Milestone", () => {
  it("245. GET /api/v1/continuity/benchmark returns full 20-transform report", async () => {
    const res = await continuityGet();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("completed");
    expect(json.report.transformedTotal).toBe(20);
    expect(json.report.falseMatches).toBe(0);
  });

  it("246. POST /api/v1/continuity/benchmark mode=compare compares two custom matrices", async () => {
    const src = makeReferencePhotoMatrix(16);
    const bright = src.map((r) => r.map((v) => Math.min(255, v + 15)));
    const res = await continuityPost(
      makePost("http://localhost/api/v1/continuity/benchmark", {
        mode: "compare",
        sourceMatrix: src,
        candidateMatrix: bright,
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.comparison.linkType).toBe("INFERRED_LINEAGE");
  });

  it("247. POST /api/v1/continuity/benchmark mode=compare rejects missing matrices with 400", async () => {
    const res = await continuityPost(
      makePost("http://localhost/api/v1/continuity/benchmark", {
        mode: "compare",
      })
    );
    expect(res.status).toBe(400);
  });

  it("248. GET /api/v1/health reports >= 18 active endpoints", async () => {
    const res = await healthGet();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(json.endpointCount).toBeGreaterThanOrEqual(18);
  });

  it("249. OpenAPI 3.1 spec documents >= 18 endpoints including /api/v1/continuity/benchmark", async () => {
    const spec = await (await openApiGet()).json();
    expect(spec.info.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(spec.paths["/api/v1/continuity/benchmark"]).toBeDefined();
    expect(Object.keys(spec.paths).length).toBeGreaterThanOrEqual(18);
  });

  it("250. Veritas v7.0 Evidence Intelligence milestone reached (250/250 tests)", () => {
    const report = runContinuity20Benchmark();
    expect(report.veritasRobustnessIndex).toBeGreaterThanOrEqual(75);
    expect(report.falseMatches).toBe(0);
  });
});
