import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { analyzeProvenanceDiff } from "@/core/forensics";
import { POST as diffPost } from "@/app/api/v1/analyze/diff/route";
import { GET as healthGet } from "@/app/api/v1/health/route";
import { GET as openApiGet } from "@/app/api/v1/openapi.json/route";

function makePost(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Veritas v4.0 — Semantic & Provenance Diff Engine", () => {
  it("166. reports UNCHANGED and identical SHA-256 for identical texts", () => {
    const t = "Document officiel certifié par Veritas.";
    const res = analyzeProvenanceDiff(t, t);
    expect(res.identical).toBe(true);
    expect(res.verdict).toBe("UNCHANGED");
    expect(res.originalSha256).toBe(res.modifiedSha256);
    expect(res.changeRatio).toBe(0);
  });

  it("167. reports MINOR_EDIT when a single non-numeric word changes", () => {
    const res = analyzeProvenanceDiff(
      "Le rapport technique annuel a été relu par toute l'équipe d'ingénieurs.",
      "Le rapport technique annuel a été validé par toute l'équipe d'ingénieurs."
    );
    expect(res.identical).toBe(false);
    expect(res.verdict).toBe("MINOR_EDIT");
    expect(res.addedTokens).toContain("validé");
    expect(res.removedTokens).toContain("relu");
    expect(res.numericChanges.numbersAltered).toBe(false);
  });

  it("168. flags CRITICAL_NUMERIC_OR_AI_REWRITE when an amount is altered", () => {
    const res = analyzeProvenanceDiff(
      "Montant total du contrat : 12500 EUR.",
      "Montant total du contrat : 92500 EUR."
    );
    expect(res.verdict).toBe("CRITICAL_NUMERIC_OR_AI_REWRITE");
    expect(res.numericChanges.numbersAltered).toBe(true);
    expect(res.numericChanges.addedNumbers).toContain(92500);
    expect(res.numericChanges.removedNumbers).toContain(12500);
  });

  it("169. detects SUBSTANTIAL_EDIT when > 30% of vocabulary is rewritten", () => {
    const res = analyzeProvenanceDiff(
      "Bonjour équipe, projet terminé rapidement aujourd'hui.",
      "Salutations distinguées, l'architecture complète vient d'être déployée sur le cloud."
    );
    expect(res.changeRatio).toBeGreaterThanOrEqual(0.3);
    expect(["SUBSTANTIAL_EDIT", "CRITICAL_NUMERIC_OR_AI_REWRITE"]).toContain(
      res.verdict
    );
  });

  it("170. detects AI rewrite shift when varied human prose becomes uniform synthetic prose", () => {
    const human =
      "Incroyable ! Hier soir, trois factures papier froissées ont été scannées sans erreur. Résultat ? Impeccable ! Même en tentant un piège subtil, l'algorithme a réagi instantanément.";
    const uniformAi =
      "Le système analyse les documents numériques avec une grande précision technique. Le module vérifie les métadonnées internes avec une grande rigueur analytique. Le moteur calcule les indicateurs statistiques avec une grande fiabilité globale. Le service génère les rapports complets avec une grande clarté visuelle.";
    const res = analyzeProvenanceDiff(human, uniformAi);
    expect(res.aiShift.delta).toBeGreaterThan(0);
    expect(res.aiShift.modifiedAiScore).toBeGreaterThan(
      res.aiShift.originalAiScore
    );
  });

  it("171. tracks exact word counts before and after edit", () => {
    const res = analyzeProvenanceDiff("Un deux trois", "Un deux trois quatre cinq");
    expect(res.originalWordCount).toBe(3);
    expect(res.modifiedWordCount).toBe(5);
  });

  it("172. detects invisible whitespace-only change via SHA-256 even when tokens match", () => {
    const res = analyzeProvenanceDiff("Hello world", "Hello  world");
    expect(res.identical).toBe(false);
    expect(res.originalSha256).not.toBe(res.modifiedSha256);
  });

  it("173. detects added numeric figure when original had no numbers", () => {
    const res = analyzeProvenanceDiff(
      "Clause de confidentialité standard.",
      "Clause de confidentialité standard avec pénalité de 50000 euros."
    );
    expect(res.numericChanges.numbersAltered).toBe(true);
    expect(res.numericChanges.addedNumbers).toEqual([50000]);
  });

  it("174. detects removed numeric figure when modified drops a number", () => {
    const res = analyzeProvenanceDiff(
      "Garantie valable 24 mois.",
      "Garantie valable sans durée précisée."
    );
    expect(res.numericChanges.numbersAltered).toBe(true);
    expect(res.numericChanges.removedNumbers).toEqual([24]);
  });
});

describe("Veritas v4.0 — Diff API, Health & OpenAPI 15-Endpoint Verification", () => {
  it("175. POST /api/v1/analyze/diff returns 200 with numeric conflict alert", async () => {
    const res = await diffPost(
      makePost("http://localhost/api/v1/analyze/diff", {
        originalText: "Salaire annuel : 45000 EUR",
        modifiedText: "Salaire annuel : 85000 EUR",
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("compared");
    expect(json.verdict).toBe("CRITICAL_NUMERIC_OR_AI_REWRITE");
  });

  it("176. POST /api/v1/analyze/diff returns UNCHANGED on identical strings", async () => {
    const res = await diffPost(
      makePost("http://localhost/api/v1/analyze/diff", {
        originalText: "Identique",
        modifiedText: "Identique",
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.identical).toBe(true);
    expect(json.verdict).toBe("UNCHANGED");
  });

  it("177. POST /api/v1/analyze/diff rejects empty modifiedText with 400", async () => {
    const res = await diffPost(
      makePost("http://localhost/api/v1/analyze/diff", {
        originalText: "Original",
        modifiedText: "",
      })
    );
    expect(res.status).toBe(400);
  });

  it("178. GET /api/v1/health reports >= 15 active endpoints", async () => {
    const res = await healthGet();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(json.endpointCount).toBeGreaterThanOrEqual(15);
  });

  it("179. OpenAPI 3.1 spec documents >= 15 endpoints including /api/v1/analyze/diff", async () => {
    const spec = await (await openApiGet()).json();
    expect(spec.info.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(spec.paths["/api/v1/analyze/diff"]).toBeDefined();
    expect(Object.keys(spec.paths).length).toBeGreaterThanOrEqual(15);
  });

  it("180. changeRatio is always bounded in [0, 1]", async () => {
    const res = analyzeProvenanceDiff("alpha beta gamma", "delta epsilon zeta");
    expect(res.changeRatio).toBeGreaterThanOrEqual(0);
    expect(res.changeRatio).toBeLessThanOrEqual(1);
  });
});
