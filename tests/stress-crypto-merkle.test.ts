import { describe, expect, it } from "vitest";
import {
  buildMerkleTree,
  canonicalJson,
  createVeritasCertificate,
  generateEd25519KeyPair,
  getMerkleProof,
  sha256,
  verifyMerkleProof,
  verifyVeritasCertificate,
} from "@/core/crypto";

const sharedKeyA = generateEd25519KeyPair();
const sharedKeyB = generateEd25519KeyPair();

describe("Stress Suite 1A — SHA-256 Avalanche & Canonicalization (100 tests)", () => {
  const cases = Array.from({ length: 100 }, (_, i) => [
    i + 1,
    `Veritas-Doc-${i + 1}-Montant-${(i + 1) * 137}EUR-Été-Türkçe`,
  ] as const);

  it.each(cases)("SHA-%i: deterministic digest & 1-char tamper divergence", (idx, text) => {
    const h1 = sha256(text);
    const h2 = sha256(text);
    const hTampered = sha256(`${text}!`);
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).not.toBe(hTampered);
    expect(canonicalJson({ z: idx, a: text })).toBe(canonicalJson({ a: text, z: idx }));
  });
});

describe("Stress Suite 1B — Binary Merkle Trees & Inclusion Proofs (100 tests)", () => {
  const treeSizes = Array.from({ length: 100 }, (_, i) => [i + 1, (i % 25) + 1] as const);

  it.each(treeSizes)(
    "MERKLE-%i: builds %i-file tree, validates inclusion proof & rejects forged leaf",
    (caseNum, fileCount) => {
      const files = Array.from({ length: fileCount }, (_, f) => ({
        path: `pkg_${caseNum}/file_${f}.ts`,
        sha256: sha256(`content_${caseNum}_${f}`),
      }));
      const tree = buildMerkleTree(files);
      const target = files[caseNum % fileCount];
      const proof = getMerkleProof(tree, target.path);

      expect(verifyMerkleProof(target.path, target.sha256, proof, tree.root)).toBe(true);
      expect(
        verifyMerkleProof(target.path, sha256("FORGED_BYTE"), proof, tree.root)
      ).toBe(false);
    }
  );
});

describe("Stress Suite 1C — Ed25519 Certificates & Multi-Vector Tamper Rejection (100 tests)", () => {
  const levels = ["none", "assisted", "modified", "generated"] as const;
  const certCases = Array.from({ length: 100 }, (_, i) => [
    i + 1,
    levels[i % 4],
    i % 3,
  ] as const);

  it.each(certCases)(
    "CERT-%i: signs with ai=%s, verifies authentic & rejects tamper mode %i",
    (idx, aiLevel, tamperMode) => {
      const content = `Official record #${idx} — total ${(idx + 5) * 42} EUR`;
      const cert = createVeritasCertificate({
        title: `Record_${idx}.txt`,
        author: "INAKOD",
        aiInvolvement: aiLevel,
        content,
        keyPair: sharedKeyA,
      });

      const ok = verifyVeritasCertificate(cert, {
        content,
        expectedPublicKeyPem: sharedKeyA.publicKeyPem,
      });
      expect(ok.valid).toBe(true);
      expect(ok.verdict).toBe("AUTHENTIC");

      if (tamperMode === 0) {
        const bad = verifyVeritasCertificate(cert, {
          content: `${content} [TAMPERED]`,
          expectedPublicKeyPem: sharedKeyA.publicKeyPem,
        });
        expect(bad.valid).toBe(false);
        expect(bad.verdict).toBe("TAMPERED");
      } else if (tamperMode === 1) {
        const forged = structuredClone(cert);
        forged.payload.author = "Attacker";
        const bad = verifyVeritasCertificate(forged);
        expect(bad.valid).toBe(false);
        expect(bad.verdict).toBe("INVALID_SIGNATURE");
      } else {
        const bad = verifyVeritasCertificate(cert, {
          content,
          expectedPublicKeyPem: sharedKeyB.publicKeyPem,
        });
        expect(bad.valid).toBe(false);
        expect(bad.verdict).toBe("INVALID_SIGNATURE");
      }
    }
  );
});
