import { describe, expect, it } from "vitest";
import { VeritasClient } from "../sdk/veritas-client";

function createMockFetch(
  handler: (url: string, init?: RequestInit) => { status: number; body: unknown }
): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const res = handler(String(input), init);
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      json: async () => res.body,
    } as Response;
  }) as typeof fetch;
}

describe("Veritas v10.0 — Official VeritasClient SDK (315-Test Milestone)", () => {
  it("301. defaults baseUrl to production Vercel deployment and strips trailing slashes", () => {
    const c1 = new VeritasClient();
    expect(c1.baseUrl).toBe("https://veritas-nine-theta.vercel.app");
    const c2 = new VeritasClient("https://example.com///");
    expect(c2.baseUrl).toBe("https://example.com");
  });

  it("302. sends optional x-veritas-api-key header when configured", async () => {
    let capturedKey = "";
    const client = new VeritasClient({
      baseUrl: "https://veritas.local",
      apiKey: "vkey_test_123",
      fetchImpl: createMockFetch((_url, init) => {
        const headers = init?.headers as Record<string, string>;
        capturedKey = headers["x-veritas-api-key"];
        return { status: 200, body: { status: "operational" } };
      }),
    });
    await client.health();
    expect(capturedKey).toBe("vkey_test_123");
  });

  it("303. calls GET /api/v1/health cleanly", async () => {
    let calledUrl = "";
    const client = new VeritasClient({
      baseUrl: "https://veritas.local",
      fetchImpl: createMockFetch((url) => {
        calledUrl = url;
        return { status: 200, body: { version: "9.0.0" } };
      }),
    });
    const res = await client.health();
    expect(calledUrl).toBe("https://veritas.local/api/v1/health");
    expect(res.version).toBe("9.0.0");
  });

  it("304. calls GET /api/v1/openapi.json cleanly", async () => {
    let calledUrl = "";
    const client = new VeritasClient({
      baseUrl: "https://veritas.local",
      fetchImpl: createMockFetch((url) => {
        calledUrl = url;
        return { status: 200, body: { openapi: "3.1.0" } };
      }),
    });
    const res = await client.openApiSpec();
    expect(calledUrl).toBe("https://veritas.local/api/v1/openapi.json");
    expect(res.openapi).toBe("3.1.0");
  });

  it("305. calls POST /api/v1/certify/sign with JSON body", async () => {
    let method = "";
    const client = new VeritasClient({
      baseUrl: "https://veritas.local",
      fetchImpl: createMockFetch((_url, init) => {
        method = init?.method ?? "";
        return { status: 201, body: { status: "certified" } };
      }),
    });
    const res = await client.signDocument({
      title: "Doc",
      author: "INAKOD",
      aiInvolvement: "none",
      content: "Hello",
    });
    expect(method).toBe("POST");
    expect(res.status).toBe("certified");
  });

  it("306. calls POST /api/v1/certify/verify cleanly", async () => {
    const client = new VeritasClient({
      baseUrl: "https://veritas.local",
      fetchImpl: createMockFetch(() => ({
        status: 200,
        body: { valid: true, verdict: "AUTHENTIC" },
      })),
    });
    const res = await client.verifyDocument({ certificate: {}, content: "ok" });
    expect(res.valid).toBe(true);
  });

  it("307. calls POST /api/v1/certify/project cleanly", async () => {
    const client = new VeritasClient({
      baseUrl: "https://veritas.local",
      fetchImpl: createMockFetch(() => ({
        status: 201,
        body: { status: "project_certified" },
      })),
    });
    const res = await client.certifyProject({
      projectName: "Demo",
      author: "INAKOD",
      aiInvolvement: "assisted",
      files: [{ path: "a.ts", content: "1" }],
    });
    expect(res.status).toBe("project_certified");
  });

  it("308. calls POST /api/v1/analyze/attribution cleanly", async () => {
    let calledUrl = "";
    const client = new VeritasClient({
      baseUrl: "https://veritas.local",
      fetchImpl: createMockFetch((url) => {
        calledUrl = url;
        return { status: 200, body: { status: "investigated" } };
      }),
    });
    await client.attribute({ modality: "text", text: "sample" });
    expect(calledUrl).toBe("https://veritas.local/api/v1/analyze/attribution");
  });

  it("309. calls GET /api/v1/continuity/benchmark cleanly", async () => {
    let calledUrl = "";
    const client = new VeritasClient({
      baseUrl: "https://veritas.local",
      fetchImpl: createMockFetch((url) => {
        calledUrl = url;
        return { status: 200, body: { status: "completed" } };
      }),
    });
    await client.runContinuityBenchmark();
    expect(calledUrl).toBe("https://veritas.local/api/v1/continuity/benchmark");
  });

  it("310. calls POST /api/v1/continuity/benchmark in compare mode", async () => {
    let parsedMode = "";
    const client = new VeritasClient({
      baseUrl: "https://veritas.local",
      fetchImpl: createMockFetch((_url, init) => {
        parsedMode = JSON.parse(String(init?.body)).mode;
        return { status: 200, body: { status: "compared" } };
      }),
    });
    await client.compareLineage([[1]], [[1]]);
    expect(parsedMode).toBe("compare");
  });

  it("311. calls POST /api/v1/evidence/investigate cleanly", async () => {
    let calledUrl = "";
    const client = new VeritasClient({
      baseUrl: "https://veritas.local",
      fetchImpl: createMockFetch((url) => {
        calledUrl = url;
        return { status: 200, body: { status: "investigated" } };
      }),
    });
    await client.investigateEvidence({ evidenceItems: [] });
    expect(calledUrl).toBe("https://veritas.local/api/v1/evidence/investigate");
  });

  it("312. calls POST /api/v1/capture/trusted in seal and verify modes", async () => {
    const modes: string[] = [];
    const client = new VeritasClient({
      baseUrl: "https://veritas.local",
      fetchImpl: createMockFetch((_url, init) => {
        modes.push(JSON.parse(String(init?.body)).mode);
        return { status: 200, body: { status: "ok" } };
      }),
    });
    await client.sealCapture({ deviceModel: "Cam", deviceOs: "iOS", segments: [] });
    await client.verifyCapture({}, []);
    expect(modes).toEqual(["seal", "verify"]);
  });

  it("313. calls GET /api/v1/training/model and GET /api/v1/benchmark/run", async () => {
    const urls: string[] = [];
    const client = new VeritasClient({
      baseUrl: "https://veritas.local",
      fetchImpl: createMockFetch((url) => {
        urls.push(url);
        return { status: 200, body: { status: "ok" } };
      }),
    });
    await client.getTrainedModel();
    await client.runBenchmark();
    expect(urls).toEqual([
      "https://veritas.local/api/v1/training/model",
      "https://veritas.local/api/v1/benchmark/run",
    ]);
  });

  it("314. throws descriptive Error when API returns HTTP 400", async () => {
    const client = new VeritasClient({
      baseUrl: "https://veritas.local",
      fetchImpl: createMockFetch(() => ({
        status: 400,
        body: { error: "INVALID_REQUEST", message: "Missing field" },
      })),
    });
    await expect(client.analyzeDiff({ originalText: "", modifiedText: "" })).rejects.toThrow(
      "Veritas API Error (400): Missing field"
    );
  });

  it("315. VERITAS v10.0 — 315/315 Automated Tests Milestone Reached!", () => {
    const client = new VeritasClient();
    expect(typeof client.fullAudit).toBe("function");
    expect(typeof client.analyzeMetadata).toBe("function");
    expect(typeof client.analyzeLiveFrame).toBe("function");
  });
});
