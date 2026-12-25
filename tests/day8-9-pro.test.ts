import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { verifyMerkleProof, verifyVeritasCertificate } from "@/core/crypto";
import {
  augmentDataset,
  getActiveDataset,
  getDatasetSummary,
  ingestDatasetSamples,
  resetActiveDataset,
  trainVeritasMetaModel,
} from "@/core/ml";
import {
  GET as datasetsGet,
  POST as datasetsPost,
} from "@/app/api/v1/datasets/route";
import { POST as projectCertPost } from "@/app/api/v1/certify/project/route";
import { POST as trainPost } from "@/app/api/v1/training/train/route";

function makePost(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Veritas v2.0 — Dataset Store, Augmentation & MLOps Pipeline", () => {
  it("106. initializes with 32 balanced default samples", () => {
    resetActiveDataset();
    const summary = getDatasetSummary();
    expect(summary.total).toBe(32);
    expect(summary.authenticCount).toBe(16);
    expect(summary.forgedCount).toBe(16);
  });

  it("107. ingests custom labeled samples into the active dataset", () => {
    resetActiveDataset();
    const summary = ingestDatasetSamples([
      {
        features: {
          cryptoValid: 1,
          fftAnomaly: 0.03,
          elaTamper: 0.04,
          textAiLikelihood: 0.1,
          benfordAnomaly: 0.05,
          spoofRisk: 0.0,
        },
        label: 0,
      },
      {
        features: {
          cryptoValid: 0,
          fftAnomaly: 0.9,
          elaTamper: 0.85,
          textAiLikelihood: 0.88,
          benfordAnomaly: 0.8,
          spoofRisk: 0.9,
        },
        label: 1,
      },
    ]);
    expect(summary.added).toBe(2);
    expect(summary.total).toBe(34);
  });

  it("108. augments dataset deterministically while keeping all features within [0, 1]", () => {
    const base = resetActiveDataset();
    const aug = augmentDataset(base, 2);
    expect(aug).toHaveLength(64);
    for (const s of aug) {
      for (const val of Object.values(s.features)) {
        expect(val).toBeGreaterThanOrEqual(0);
        expect(val).toBeLessThanOrEqual(1);
      }
    }
  });

  it("109. meta-model trains cleanly on augmented 96-sample dataset with F1 >= 0.90", () => {
    const base = resetActiveDataset();
    const aug = augmentDataset(base, 2);
    const model = trainVeritasMetaModel([...base, ...aug], { epochs: 250 });
    expect(model.sampleCount).toBe(96);
    expect(model.metrics.f1Score).toBeGreaterThanOrEqual(0.9);
  });

  it("110. GET /api/v1/datasets returns active dataset summary and preview", async () => {
    resetActiveDataset();
    const res = await datasetsGet();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.summary.total).toBe(32);
    expect(json.preview).toHaveLength(6);
  });

  it("111. POST /api/v1/datasets ingests new samples and returns 201", async () => {
    resetActiveDataset();
    const res = await datasetsPost(
      makePost("http://localhost/api/v1/datasets", {
        action: "ingest",
        samples: [
          {
            features: {
              cryptoValid: 0,
              fftAnomaly: 0.8,
              elaTamper: 0.85,
              textAiLikelihood: 0.79,
              benfordAnomaly: 0.77,
              spoofRisk: 0.7,
            },
            label: 1,
          },
        ],
      })
    );
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.summary.total).toBe(33);
  });

  it("112. POST /api/v1/datasets action=augment doubles dataset size", async () => {
    resetActiveDataset();
    const res = await datasetsPost(
      makePost("http://localhost/api/v1/datasets", {
        action: "augment",
        multiplier: 1,
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.summary.total).toBe(64);
  });

  it("113. POST /api/v1/training/train automatically uses the expanded active dataset", async () => {
    expect(getActiveDataset().length).toBe(64);
    const res = await trainPost(
      makePost("http://localhost/api/v1/training/train", { epochs: 200 })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.model.sampleCount).toBe(64);
    expect(json.model.metrics.f1Score).toBeGreaterThanOrEqual(0.9);
  });

  it("114. POST /api/v1/datasets action=reset restores default 32 samples", async () => {
    const res = await datasetsPost(
      makePost("http://localhost/api/v1/datasets", { action: "reset" })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.summary.total).toBe(32);
  });

  it("115. POST /api/v1/datasets rejects ingest with empty samples array", async () => {
    const res = await datasetsPost(
      makePost("http://localhost/api/v1/datasets", {
        action: "ingest",
        samples: [],
      })
    );
    expect(res.status).toBe(400);
  });
});

describe("Veritas v2.0 — Multi-File Project Audit & Merkle Certification API", () => {
  const sampleProjectFiles = [
    { path: "src/index.ts", content: "export const veritas = 'v2.0';" },
    { path: "src/crypto.ts", content: "export function hash(x: string) { return x; }" },
    { path: "docs/policy.txt", content: "Politique de sécurité et intégrité documentaire Veritas." },
    { path: "README.md", content: "# Veritas Project Audit Demo" },
  ];

  it("116. POST /api/v1/certify/project seals multi-file project with Merkle root and QR", async () => {
    const res = await projectCertPost(
      makePost("http://localhost/api/v1/certify/project", {
        projectName: "VeritasCore",
        author: "INAKOD",
        aiInvolvement: "assisted",
        aiModelsUsed: ["Veritas-v2"],
        files: sampleProjectFiles,
      })
    );
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.status).toBe("project_certified");
    expect(json.fileCount).toBe(4);
    expect(json.merkleRoot).toMatch(/^[0-9a-f]{64}$/);
    expect(json.qrSvg).toContain("<svg");
  });

  it("117. every file audit returned by /certify/project has a mathematically valid Merkle inclusion proof", async () => {
    const res = await projectCertPost(
      makePost("http://localhost/api/v1/certify/project", {
        projectName: "ProofCheck",
        author: "INAKOD",
        aiInvolvement: "none",
        files: sampleProjectFiles,
      })
    );
    const json = await res.json();
    for (const audit of json.fileAudits) {
      const ok = verifyMerkleProof(
        audit.path,
        audit.sha256,
        audit.merkleProof,
        json.merkleRoot
      );
      expect(ok).toBe(true);
    }
  });

  it("118. project certificate passes verifyVeritasCertificate against original files", async () => {
    const res = await projectCertPost(
      makePost("http://localhost/api/v1/certify/project", {
        projectName: "VerifyPass",
        author: "INAKOD",
        aiInvolvement: "assisted",
        files: sampleProjectFiles,
      })
    );
    const json = await res.json();
    const check = verifyVeritasCertificate(json.certificate, {
      files: sampleProjectFiles,
    });
    expect(check.valid).toBe(true);
    expect(check.verdict).toBe("AUTHENTIC");
  });

  it("119. project certificate catches single-file modification in sealed project", async () => {
    const res = await projectCertPost(
      makePost("http://localhost/api/v1/certify/project", {
        projectName: "VerifyFail",
        author: "INAKOD",
        aiInvolvement: "none",
        files: sampleProjectFiles,
      })
    );
    const json = await res.json();
    const modified = sampleProjectFiles.map((f) =>
      f.path === "src/index.ts"
        ? { ...f, content: "export const veritas = 'HACKED';" }
        : f
    );
    const check = verifyVeritasCertificate(json.certificate, {
      files: modified,
    });
    expect(check.valid).toBe(false);
    expect(check.verdict).toBe("TAMPERED");
  });

  it("120. computes per-file byte size, charEntropy and averageAiLikelihoodScore", async () => {
    const res = await projectCertPost(
      makePost("http://localhost/api/v1/certify/project", {
        projectName: "MetricsCheck",
        author: "INAKOD",
        aiInvolvement: "assisted",
        files: sampleProjectFiles,
      })
    );
    const json = await res.json();
    expect(json.averageAiLikelihoodScore).toBeGreaterThanOrEqual(0);
    expect(json.averageAiLikelihoodScore).toBeLessThanOrEqual(100);
    for (const audit of json.fileAudits) {
      expect(audit.bytes).toBeGreaterThan(0);
      expect(audit.charEntropy).toBeGreaterThan(0);
    }
  });

  it("121. normalizes Windows backslash paths consistently in Merkle tree", async () => {
    const winFiles = [
      { path: "src\\alpha.ts", content: "export const a = 1;" },
      { path: "src\\beta.ts", content: "export const b = 2;" },
    ];
    const res = await projectCertPost(
      makePost("http://localhost/api/v1/certify/project", {
        projectName: "WinPaths",
        author: "INAKOD",
        aiInvolvement: "none",
        files: winFiles,
      })
    );
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.fileAudits[0].path).toBe("src/alpha.ts");
  });

  it("122. handles single-file project certification cleanly", async () => {
    const res = await projectCertPost(
      makePost("http://localhost/api/v1/certify/project", {
        projectName: "SingleFile",
        author: "INAKOD",
        aiInvolvement: "generated",
        files: [{ path: "only.txt", content: "Unique file content" }],
      })
    );
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.fileCount).toBe(1);
    expect(json.fileAudits[0].merkleProof).toHaveLength(0);
  });

  it("123. rejects /certify/project with empty files array (400)", async () => {
    const res = await projectCertPost(
      makePost("http://localhost/api/v1/certify/project", {
        projectName: "Empty",
        author: "INAKOD",
        aiInvolvement: "none",
        files: [],
      })
    );
    expect(res.status).toBe(400);
  });

  it("124. rejects /certify/project with missing projectName (400)", async () => {
    const res = await projectCertPost(
      makePost("http://localhost/api/v1/certify/project", {
        projectName: "",
        author: "INAKOD",
        aiInvolvement: "none",
        files: sampleProjectFiles,
      })
    );
    expect(res.status).toBe(400);
  });

  it("125. rejects /certify/project with invalid aiInvolvement enum (400)", async () => {
    const res = await projectCertPost(
      makePost("http://localhost/api/v1/certify/project", {
        projectName: "BadEnum",
        author: "INAKOD",
        aiInvolvement: "unknown_mode",
        files: sampleProjectFiles,
      })
    );
    expect(res.status).toBe(400);
  });
});
