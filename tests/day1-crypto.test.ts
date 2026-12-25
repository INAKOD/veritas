import { describe, expect, it } from "vitest";
import {
  buildMerkleTree,
  canonicalJson,
  createVeritasCertificate,
  generateCertificateQrSvg,
  generateEd25519KeyPair,
  getMerkleProof,
  sha256,
  sha256Canonical,
  verifyMerkleProof,
  verifyVeritasCertificate,
} from "@/core/crypto";

describe("Veritas Day 1 — Hashing & Canonicalization", () => {
  it("01. produces deterministic 64-char hex SHA-256 digests", () => {
    const h1 = sha256("Veritas Integrity Engine");
    const h2 = sha256("Veritas Integrity Engine");
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
  });

  it("02. detects a 1-character change via avalanche effect", () => {
    const h1 = sha256("Montant: 1000 EUR");
    const h2 = sha256("Montant: 1001 EUR");
    expect(h1).not.toBe(h2);
  });

  it("03. canonicalizes nested objects independently of key order", () => {
    const a = { b: 2, a: { z: true, y: [3, 1] } };
    const b = { a: { y: [3, 1], z: true }, b: 2 };
    expect(canonicalJson(a)).toBe(canonicalJson(b));
    expect(sha256Canonical(a)).toBe(sha256Canonical(b));
  });

  it("04. handles binary Buffer hashing identically to UTF-8 string", () => {
    const text = "Document officiel certifié Veritas";
    expect(sha256(Buffer.from(text, "utf8"))).toBe(sha256(text));
  });
});

describe("Veritas Day 1 — Binary Merkle Tree", () => {
  const sampleFiles = [
    { path: "src/index.ts", sha256: sha256("console.log('veritas');") },
    { path: "README.md", sha256: sha256("# Veritas") },
    { path: "docs/audit.txt", sha256: sha256("Audit report v1") },
    { path: "data/budget.csv", sha256: sha256("item,amount\nA,120") },
    { path: "config/app.json", sha256: sha256('{"env":"prod"}') },
  ];

  it("05. builds a valid Merkle tree for a single file", () => {
    const tree = buildMerkleTree([sampleFiles[0]]);
    expect(tree.root).toMatch(/^[0-9a-f]{64}$/);
    expect(tree.leaves).toHaveLength(1);
  });

  it("06. builds an order-independent Merkle root for multiple files", () => {
    const treeA = buildMerkleTree(sampleFiles);
    const treeB = buildMerkleTree([...sampleFiles].reverse());
    expect(treeA.root).toBe(treeB.root);
  });

  it("07. throws when attempting to build a Merkle tree with zero files", () => {
    expect(() => buildMerkleTree([])).toThrow();
  });

  it("08. verifies Merkle inclusion proofs for every file in an odd-sized tree", () => {
    const tree = buildMerkleTree(sampleFiles);
    for (const file of sampleFiles) {
      const proof = getMerkleProof(tree, file.path);
      const valid = verifyMerkleProof(
        file.path,
        file.sha256,
        proof,
        tree.root
      );
      expect(valid).toBe(true);
    }
  });

  it("09. rejects a Merkle inclusion proof if file content is modified", () => {
    const tree = buildMerkleTree(sampleFiles);
    const proof = getMerkleProof(tree, "data/budget.csv");
    const forgedHash = sha256("item,amount\nA,999999");
    expect(
      verifyMerkleProof("data/budget.csv", forgedHash, proof, tree.root)
    ).toBe(false);
  });

  it("10. rejects a Merkle inclusion proof if file path is spoofed", () => {
    const tree = buildMerkleTree(sampleFiles);
    const proof = getMerkleProof(tree, "README.md");
    expect(
      verifyMerkleProof("FAKE.md", sampleFiles[1].sha256, proof, tree.root)
    ).toBe(false);
  });
});

describe("Veritas Day 1 — Ed25519 Certificates & Tamper Detection", () => {
  it("11. signs and verifies a single document certificate", () => {
    const keyPair = generateEd25519KeyPair();
    const content = "Contrat de prestation signé le 25/12/2026.";
    const cert = createVeritasCertificate({
      title: "Contrat.txt",
      author: "INAKOD",
      aiInvolvement: "none",
      content,
      keyPair,
    });

    const result = verifyVeritasCertificate(cert, {
      content,
      expectedPublicKeyPem: keyPair.publicKeyPem,
    });

    expect(result.valid).toBe(true);
    expect(result.verdict).toBe("AUTHENTIC");
    expect(cert.payload.aiInvolvement).toBe("none");
  });

  it("12. detects 1-byte tampering in certified document content", () => {
    const content = "Montant total approuvé : 15 000 EUR.";
    const cert = createVeritasCertificate({
      title: "Facture-042.txt",
      author: "INAKOD",
      aiInvolvement: "assisted",
      aiModelsUsed: ["Veritas-v0.1"],
      content,
    });

    const result = verifyVeritasCertificate(cert, {
      content: "Montant total approuvé : 55 000 EUR.",
    });

    expect(result.valid).toBe(false);
    expect(result.verdict).toBe("TAMPERED");
  });

  it("13. detects tampering of the AI involvement claim inside the certificate", () => {
    const cert = createVeritasCertificate({
      title: "Article.md",
      author: "INAKOD",
      aiInvolvement: "generated",
      content: "Texte généré par IA.",
    });

    // Attacker tries to hide that AI generated the document
    const forged = structuredClone(cert);
    forged.payload.aiInvolvement = "none";

    const result = verifyVeritasCertificate(forged);
    expect(result.valid).toBe(false);
    expect(result.verdict).toBe("INVALID_SIGNATURE");
  });

  it("14. detects tampering of the author or timestamp in the certificate", () => {
    const cert = createVeritasCertificate({
      title: "Rapport.pdf",
      author: "INAKOD",
      aiInvolvement: "modified",
      content: "Contenu original.",
    });

    const forged = structuredClone(cert);
    forged.payload.author = "Imposteur";

    const result = verifyVeritasCertificate(forged);
    expect(result.valid).toBe(false);
    expect(result.verdict).toBe("INVALID_SIGNATURE");
  });

  it("15. rejects verification when checked against a different public key", () => {
    const keyA = generateEd25519KeyPair();
    const keyB = generateEd25519KeyPair();
    const cert = createVeritasCertificate({
      title: "Secret.txt",
      author: "INAKOD",
      aiInvolvement: "none",
      content: "Original",
      keyPair: keyA,
    });

    const result = verifyVeritasCertificate(cert, {
      expectedPublicKeyPem: keyB.publicKeyPem,
    });
    expect(result.valid).toBe(false);
    expect(result.verdict).toBe("INVALID_SIGNATURE");
  });

  it("16. certifies and verifies an entire multi-file project via Merkle root", () => {
    const projectFiles = [
      { path: "src/app.ts", content: "export const v = 1;" },
      { path: "src/math.ts", content: "export const add = (a: number, b: number) => a + b;" },
      { path: "package.json", content: '{"name":"demo"}' },
    ];

    const cert = createVeritasCertificate({
      title: "Demo Project v1.0",
      author: "INAKOD",
      aiInvolvement: "assisted",
      files: projectFiles,
    });

    const ok = verifyVeritasCertificate(cert, { files: projectFiles });
    expect(ok.valid).toBe(true);
    expect(ok.verdict).toBe("AUTHENTIC");

    const alteredFiles = [
      projectFiles[0],
      { path: "src/math.ts", content: "export const add = (a: number, b: number) => a - b;" },
      projectFiles[2],
    ];
    const fail = verifyVeritasCertificate(cert, { files: alteredFiles });
    expect(fail.valid).toBe(false);
    expect(fail.verdict).toBe("TAMPERED");
  });

  it("17. generates a valid inline SVG QR code embedding compact provenance data", async () => {
    const cert = createVeritasCertificate({
      title: "Diplôme.pdf",
      author: "INAKOD",
      aiInvolvement: "none",
      content: "Diplôme officiel",
    });

    const { qrPayload, svg } = await generateCertificateQrSvg(cert);
    expect(qrPayload.id).toBe(cert.payload.certificateId);
    expect(qrPayload.ai).toBe("none");
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
  });
});
