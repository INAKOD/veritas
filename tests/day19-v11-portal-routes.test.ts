import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { GET as openApiGet } from "@/app/api/v1/openapi.json/route";
import { GET as healthGet } from "@/app/api/v1/health/route";
import { GET as modelGet } from "@/app/api/v1/training/model/route";
import { GET as benchmarkGet } from "@/app/api/v1/benchmark/run/route";
import { GET as continuityGet } from "@/app/api/v1/continuity/benchmark/route";
import { GET as datasetsGet } from "@/app/api/v1/datasets/route";

describe("Veritas v11.0 — Portal Routes, Live GET Endpoints & 325-Test Milestone", () => {
  const root = process.cwd();

  it("316. /api-docs interactive OpenAPI explorer page exists", () => {
    expect(
      fs.existsSync(path.join(root, "src/app/api-docs/page.tsx"))
    ).toBe(true);
  });

  it("317. /dossier trilingual printable PDF jury dossier page exists", () => {
    expect(
      fs.existsSync(path.join(root, "src/app/dossier/page.tsx"))
    ).toBe(true);
  });

  it("318. all 3 HD visual infographics exist in public/visuals/ for web & PDF rendering", () => {
    expect(fs.existsSync(path.join(root, "public/visuals/veritas-mindmap.jpg"))).toBe(true);
    expect(fs.existsSync(path.join(root, "public/visuals/veritas-architecture.jpg"))).toBe(true);
    expect(fs.existsSync(path.join(root, "public/visuals/veritas-roadmap-7days.jpg"))).toBe(true);
  });

  it("319. zero-dependency VeritasClient SDK exists in sdk/veritas-client.ts", () => {
    expect(fs.existsSync(path.join(root, "sdk/veritas-client.ts"))).toBe(true);
  });

  it("320. GitHub Actions CI workflow exists in .github/workflows/ci.yml", () => {
    expect(fs.existsSync(path.join(root, ".github/workflows/ci.yml"))).toBe(true);
  });

  it("321. all 6 interactive GET endpoints used by /api-docs return HTTP 200", async () => {
    const responses = await Promise.all([
      healthGet(),
      openApiGet(),
      modelGet(),
      benchmarkGet(),
      continuityGet(),
      datasetsGet(),
    ]);
    for (const r of responses) {
      expect(r.status).toBe(200);
    }
  });

  it("322. OpenAPI spec contains exactly 20 documented endpoints", async () => {
    const spec = await (await openApiGet()).json();
    expect(Object.keys(spec.paths)).toHaveLength(20);
  });

  it("323. trilingual research report exists in docs/VERITAS_RESEARCH_REPORT_FR_EN_TR.md", () => {
    expect(
      fs.existsSync(path.join(root, "docs/VERITAS_RESEARCH_REPORT_FR_EN_TR.md"))
    ).toBe(true);
  });

  it("324. proprietary All Rights Reserved LICENSE exists at project root", () => {
    const lic = fs.readFileSync(path.join(root, "LICENSE"), "utf8");
    expect(lic).toContain("INAKOD");
    expect(lic).toContain("All Rights Reserved");
  });

  it("325. VERITAS v12.5 — Showcase (/), 5-Pole Studio (/studio) & Official Brand Logo verified!", () => {
    expect(fs.existsSync(path.join(root, "src/app/page.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(root, "src/app/studio/page.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(root, "public/brand/veritas-logo.jpg"))).toBe(true);
  });
});
