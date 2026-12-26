/**
 * Veritas Evidence Intelligence — Official Zero-Dependency TypeScript/JavaScript SDK
 * Copyright (c) 2026 INAKOD. All Rights Reserved.
 *
 * Allows any external company or application to integrate Veritas cryptographic
 * certification, mathematical forensics, multimodal AI attribution, Continuity Engine,
 * Reality Gap, Unknown OOD, Dispute Protocol, and Trusted Capture.
 */

export interface VeritasClientOptions {
  baseUrl?: string;
  apiKey?: string;
  fetchImpl?: typeof fetch;
}

export class VeritasClient {
  public readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly fetchFn: typeof fetch;

  constructor(options?: VeritasClientOptions | string) {
    if (typeof options === "string") {
      this.baseUrl = options.replace(/\/+$/, "");
      this.fetchFn = globalThis.fetch.bind(globalThis);
    } else {
      this.baseUrl = (
        options?.baseUrl ?? "https://veritas-nine-theta.vercel.app"
      ).replace(/\/+$/, "");
      this.apiKey = options?.apiKey;
      this.fetchFn = options?.fetchImpl ?? globalThis.fetch.bind(globalThis);
    }
  }

  private async request<T>(
    path: string,
    method: "GET" | "POST",
    body?: unknown
  ): Promise<T> {
    const headers: Record<string, string> = {
      Accept: "application/json",
    };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (this.apiKey) {
      headers["x-veritas-api-key"] = this.apiKey;
    }

    const res = await this.fetchFn(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(
        `Veritas API Error (${res.status}): ${data?.message ?? data?.error ?? "Request failed"}`
      );
    }
    return data as T;
  }

  health() {
    return this.request<Record<string, unknown>>("/api/v1/health", "GET");
  }

  openApiSpec() {
    return this.request<Record<string, unknown>>("/api/v1/openapi.json", "GET");
  }

  signDocument(payload: {
    title: string;
    author: string;
    aiInvolvement: "none" | "assisted" | "modified" | "generated";
    content?: string;
    contentBase64?: string;
    aiModelsUsed?: string[];
  }) {
    return this.request<Record<string, unknown>>(
      "/api/v1/certify/sign",
      "POST",
      payload
    );
  }

  verifyDocument(payload: {
    certificate: unknown;
    content?: string;
    contentBase64?: string;
  }) {
    return this.request<Record<string, unknown>>(
      "/api/v1/certify/verify",
      "POST",
      payload
    );
  }

  certifyProject(payload: {
    projectName: string;
    author: string;
    aiInvolvement: "none" | "assisted" | "modified" | "generated";
    files: Array<{ path: string; content: string }>;
  }) {
    return this.request<Record<string, unknown>>(
      "/api/v1/certify/project",
      "POST",
      payload
    );
  }

  analyzeText(payload: { text: string; numbers?: number[] }) {
    return this.request<Record<string, unknown>>(
      "/api/v1/analyze/text",
      "POST",
      payload
    );
  }

  analyzeForensics(payload: {
    pixelMatrix?: number[][];
    numbers?: number[];
    referenceDHash?: string;
  }) {
    return this.request<Record<string, unknown>>(
      "/api/v1/analyze/forensics",
      "POST",
      payload
    );
  }

  analyzeMetadata(payload: {
    fileBase64: string;
    fileName?: string;
    declaredFormat?: string;
  }) {
    return this.request<Record<string, unknown>>(
      "/api/v1/analyze/metadata",
      "POST",
      payload
    );
  }

  analyzeDiff(payload: { originalText: string; modifiedText: string }) {
    return this.request<Record<string, unknown>>(
      "/api/v1/analyze/diff",
      "POST",
      payload
    );
  }

  analyzeLiveFrame(payload: { pixelMatrix: number[][]; source?: string }) {
    return this.request<Record<string, unknown>>(
      "/api/v1/analyze/live-frame",
      "POST",
      payload
    );
  }

  verifyClaim(payload: { claim: string; sources: string[] }) {
    return this.request<Record<string, unknown>>(
      "/api/v1/analyze/claim",
      "POST",
      payload
    );
  }

  fullAudit(payload: Record<string, unknown>) {
    return this.request<Record<string, unknown>>(
      "/api/v1/analyze/full-audit",
      "POST",
      payload
    );
  }

  attribute(payload: Record<string, unknown>) {
    return this.request<Record<string, unknown>>(
      "/api/v1/analyze/attribution",
      "POST",
      payload
    );
  }

  runContinuityBenchmark() {
    return this.request<Record<string, unknown>>(
      "/api/v1/continuity/benchmark",
      "GET"
    );
  }

  compareLineage(sourceMatrix: number[][], candidateMatrix: number[][]) {
    return this.request<Record<string, unknown>>(
      "/api/v1/continuity/benchmark",
      "POST",
      { mode: "compare", sourceMatrix, candidateMatrix }
    );
  }

  investigateEvidence(payload: Record<string, unknown>) {
    return this.request<Record<string, unknown>>(
      "/api/v1/evidence/investigate",
      "POST",
      payload
    );
  }

  sealCapture(payload: Record<string, unknown>) {
    return this.request<Record<string, unknown>>(
      "/api/v1/capture/trusted",
      "POST",
      { mode: "seal", ...payload }
    );
  }

  verifyCapture(manifest: unknown, liveSegments: Array<{ index: number; content: string }>) {
    return this.request<Record<string, unknown>>(
      "/api/v1/capture/trusted",
      "POST",
      { mode: "verify", manifest, liveSegments }
    );
  }

  getTrainedModel() {
    return this.request<Record<string, unknown>>(
      "/api/v1/training/model",
      "GET"
    );
  }

  runBenchmark() {
    return this.request<Record<string, unknown>>("/api/v1/benchmark/run", "GET");
  }
}
