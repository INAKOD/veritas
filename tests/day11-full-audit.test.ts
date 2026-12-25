import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  createVeritasCertificate,
  verifyVeritasCertificate,
} from "@/core/crypto";
import { POST as fullAuditPost } from "@/app/api/v1/analyze/full-audit/route";
import { GET as openApiGet } from "@/app/api/v1/openapi.json/route";
import { GET as healthGet } from "@/app/api/v1/health/route";

function makePost(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeNaturalMatrix(size = 16): number[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => Math.round(((x + y) / (2 * size)) * 200 + 20))
  );
}

function makeSpoofedMatrix(size = 32): number[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) =>
      Math.round(
        130 + 90 * Math.sin((2 * Math.PI * x) / 4) * Math.cos((2 * Math.PI * y) / 4)
      )
    )
  );
}

describe("Veritas v3.5 — Master Orchestrator (/api/v1/analyze/full-audit)", () => {
  it("151. executes all engines in one call on an authentic multimodal bundle", async () => {
    const text =
      "Rapport annuel vérifié ! Les comptes de 2026 ont été contrôlés manuellement sur pièces originales. Zéro falsification détectée.";
    const cert = createVeritasCertificate({
      title: "Rapport2026.txt",
      author: "INAKOD",
      aiInvolvement: "none",
      content: text,
    });
    const naturalNumbers = Array.from({ length: 30 }, (_, i) =>
      Math.round(Math.pow(1.12, i + 1) * 10)
    );
    const pngB64 = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.from("jumb c2pa.actions contentauth", "latin1"),
    ]).toString("base64");

    const res = await fullAuditPost(
      makePost("http://localhost/api/v1/analyze/full-audit", {
        title: "Bundle Authentique",
        author: "INAKOD",
        text,
        numbers: naturalNumbers,
        pixelMatrix: makeNaturalMatrix(16),
        fileBase64: pngB64,
        fileName: "scan.png",
        claim: "Les comptes de 2026 ont été contrôlés sur pièces originales.",
        sources: [text],
        certificate: cert,
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("audited");
    expect(json.auditSummary.enginesExecuted).toEqual(
      expect.arrayContaining([
        "cryptography",
        "text_forensics",
        "benford_law",
        "fft2d",
        "ela_heatmap",
        "dhash",
        "binary_metadata",
        "claim_nli",
        "meta_model_fusion",
      ])
    );
    expect(json.results.cryptoResult.valid).toBe(true);
    expect(json.results.claimCheck.verdict).toBe("SUPPORTED");
    expect(json.results.metaPrediction.predictedClass).toBe("AUTHENTIC");
  });

  it("152. cryptographically seals the full audit report itself with Ed25519", async () => {
    const res = await fullAuditPost(
      makePost("http://localhost/api/v1/analyze/full-audit", {
        title: "SealedAudit",
        text: "Document officiel de test pour scellement du rapport d'audit Veritas.",
        sealAuditReport: true,
      })
    );
    const json = await res.json();
    expect(json.auditCertificate).toBeDefined();
    const check = verifyVeritasCertificate(json.auditCertificate, {
      content: JSON.stringify(json.auditSummary),
    });
    expect(check.valid).toBe(true);
    expect(check.verdict).toBe("AUTHENTIC");
  });

  it("153. omits auditCertificate when sealAuditReport is false", async () => {
    const res = await fullAuditPost(
      makePost("http://localhost/api/v1/analyze/full-audit", {
        title: "UnsealedAudit",
        text: "Texte simple sans scellement du rapport final.",
        sealAuditReport: false,
      })
    );
    const json = await res.json();
    expect(json.auditCertificate).toBeUndefined();
  });

  it("154. triggers CRITICAL_ALERT and FORGED_OR_AI when certificate is tampered + spoofed pixels", async () => {
    const cert = createVeritasCertificate({
      title: "Contrat.txt",
      author: "INAKOD",
      aiInvolvement: "none",
      content: "Montant original : 1000 EUR",
    });

    const res = await fullAuditPost(
      makePost("http://localhost/api/v1/analyze/full-audit", {
        title: "Attaque Combinée",
        text: "Montant original : 99999 EUR. Le système analyse les documents avec une grande précision. Le module vérifie les données avec une grande rigueur. Le moteur calcule les scores avec une grande fiabilité.",
        numbers: Array.from({ length: 30 }, (_, i) => 900 + i),
        pixelMatrix: makeSpoofedMatrix(32),
        certificate: cert,
      })
    );

    const json = await res.json();
    expect(json.results.cryptoResult.valid).toBe(false);
    expect(json.auditSummary.trustVerdict).toBe("CRITICAL_ALERT");
    expect(json.results.metaPrediction.predictedClass).toBe("FORGED_OR_AI");
  });

  it("155. supports text-only full audit", async () => {
    const res = await fullAuditPost(
      makePost("http://localhost/api/v1/analyze/full-audit", {
        text: "Simple texte humain ! Court, vivant, varié et spontané pour vérifier le mode texte seul.",
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.results.textForensics).toBeDefined();
    expect(json.results.fft).toBeUndefined();
  });

  it("156. supports pixelMatrix-only full audit", async () => {
    const res = await fullAuditPost(
      makePost("http://localhost/api/v1/analyze/full-audit", {
        pixelMatrix: makeNaturalMatrix(16),
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.results.fft).toBeDefined();
    expect(json.results.ela).toBeDefined();
    expect(json.results.dHash).toMatch(/^[0-9a-f]{16}$/);
  });

  it("157. supports binary metadata-only full audit (detects PDF incremental edit)", async () => {
    const pdfB64 = Buffer.from(
      "%PDF-1.7\n<< /Producer (Photoshop) >>\n%%EOF\n%%EOF",
      "latin1"
    ).toString("base64");
    const res = await fullAuditPost(
      makePost("http://localhost/api/v1/analyze/full-audit", {
        fileBase64: pdfB64,
        fileName: "doc.pdf",
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.results.metadata.pdfDetails.incrementalEditsDetected).toBe(true);
  });

  it("158. supports claim-only full audit with contradiction detection", async () => {
    const res = await fullAuditPost(
      makePost("http://localhost/api/v1/analyze/full-audit", {
        claim: "Le budget approuvé est de 500000 euros.",
        sources: ["Le budget approuvé est de 50000 euros."],
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.results.claimCheck.verdict).toBe("CONTRADICTED");
  });

  it("159. supports numbers-only full audit with Benford analysis", async () => {
    const res = await fullAuditPost(
      makePost("http://localhost/api/v1/analyze/full-audit", {
        numbers: Array.from({ length: 40 }, (_, i) => 850 + i),
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.results.benford.conformity).toBe("NON_CONFORMITY");
  });

  it("160. rejects empty full-audit request with 400", async () => {
    const res = await fullAuditPost(
      makePost("http://localhost/api/v1/analyze/full-audit", {})
    );
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe("INVALID_REQUEST");
  });

  it("161. GET /api/v1/health reports v3.5+ with >= 14 endpoints", async () => {
    const res = await healthGet();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.version).toMatch(/^[34]\.\d+\.\d+$/);
    expect(json.endpointCount).toBeGreaterThanOrEqual(14);
  });

  it("162. OpenAPI spec includes /api/v1/analyze/full-audit", async () => {
    const spec = await (await openApiGet()).json();
    expect(spec.paths["/api/v1/analyze/full-audit"]).toBeDefined();
    expect(Object.keys(spec.paths).length).toBeGreaterThanOrEqual(14);
  });

  it("163. extracts numbers automatically from text when numbers array is omitted", async () => {
    const nums = Array.from({ length: 25 }, (_, i) => 900 + i).join(", ");
    const res = await fullAuditPost(
      makePost("http://localhost/api/v1/analyze/full-audit", {
        text: `Liste des factures suspectes : ${nums}.`,
      })
    );
    const json = await res.json();
    expect(json.results.benford.sufficientSample).toBe(true);
    expect(json.results.benford.conformity).toBe("NON_CONFORMITY");
  });

  it("164. returns valid ISO timestamp in auditSummary.auditedAt", async () => {
    const res = await fullAuditPost(
      makePost("http://localhost/api/v1/analyze/full-audit", {
        text: "Vérification de l'horodatage ISO-8601 du rapport d'audit Veritas.",
      })
    );
    const json = await res.json();
    expect(Date.parse(json.auditSummary.auditedAt)).not.toBeNaN();
  });

  it("165. full-audit trustScore is always bounded in [0, 100]", async () => {
    const res = await fullAuditPost(
      makePost("http://localhost/api/v1/analyze/full-audit", {
        text: "Test de bornes du score de confiance Veritas.",
        pixelMatrix: makeNaturalMatrix(16),
      })
    );
    const json = await res.json();
    expect(json.auditSummary.trustScore).toBeGreaterThanOrEqual(0);
    expect(json.auditSummary.trustScore).toBeLessThanOrEqual(100);
  });
});
