import crypto from "node:crypto";
import { canonicalJson, sha256 } from "./hash";
import { buildMerkleTree, type MerkleFileEntry } from "./merkle";

export type AiInvolvementLevel = "none" | "assisted" | "modified" | "generated";

export interface VeritasKeyPair {
  keyId: string;
  publicKeyPem: string;
  privateKeyPem: string;
}

export interface VeritasCertificatePayload {
  version: "veritas-cert-v1";
  certificateId: string;
  issuedAt: string;
  title: string;
  author: string;
  contentType: string;
  aiInvolvement: AiInvolvementLevel;
  aiModelsUsed: string[];
  aiNotes: string;
  contentSha256: string;
  merkleRoot: string;
  fileCount: number;
  files: MerkleFileEntry[];
  keyId: string;
}

export interface VeritasCertificate {
  payload: VeritasCertificatePayload;
  algorithm: "Ed25519";
  signatureBase64: string;
  publicKeyPem: string;
}

export interface SignContentInput {
  title: string;
  author: string;
  contentType?: string;
  aiInvolvement: AiInvolvementLevel;
  aiModelsUsed?: string[];
  aiNotes?: string;
  /** Raw UTF-8 text or Buffer for single-document certification */
  content?: string | Buffer;
  /** Optional multi-file manifest for sealing an entire project */
  files?: Array<{ path: string; content: string | Buffer }>;
  /** Optional custom Ed25519 key pair (defaults to active Veritas authority key) */
  keyPair?: VeritasKeyPair;
}

export interface VerificationCheck {
  name: string;
  passed: boolean;
  detail: string;
}

export interface VerificationResult {
  valid: boolean;
  verdict: "AUTHENTIC" | "TAMPERED" | "INVALID_SIGNATURE";
  certificateId: string;
  checks: VerificationCheck[];
  summary: string;
}

let cachedAuthorityKeyPair: VeritasKeyPair | null = null;

/**
 * Generates a fresh Ed25519 key pair for signing Veritas certificates.
 */
export function generateEd25519KeyPair(): VeritasKeyPair {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519", {
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  const keyId = `vk_${sha256(publicKey).slice(0, 16)}`;
  return {
    keyId,
    publicKeyPem: publicKey,
    privateKeyPem: privateKey,
  };
}

/**
 * Returns the active Veritas signing keypair (loaded from env if configured,
 * or deterministically initialized in memory for the runtime).
 */
export function getAuthorityKeyPair(): VeritasKeyPair {
  if (cachedAuthorityKeyPair) {
    return cachedAuthorityKeyPair;
  }

  const envPub = process.env.VERITAS_PUBLIC_KEY_PEM?.replace(/\\n/g, "\n");
  const envPriv = process.env.VERITAS_PRIVATE_KEY_PEM?.replace(/\\n/g, "\n");

  if (envPub && envPriv) {
    cachedAuthorityKeyPair = {
      keyId: `vk_${sha256(envPub).slice(0, 16)}`,
      publicKeyPem: envPub,
      privateKeyPem: envPriv,
    };
    return cachedAuthorityKeyPair;
  }

  cachedAuthorityKeyPair = generateEd25519KeyPair();
  return cachedAuthorityKeyPair;
}

/**
 * Creates a cryptographically signed Veritas Certificate (Ed25519 + SHA-256 + Merkle Root).
 */
export function createVeritasCertificate(
  input: SignContentInput
): VeritasCertificate {
  const keyPair = input.keyPair ?? getAuthorityKeyPair();

  let fileEntries: MerkleFileEntry[];
  let primaryContentHash: string;

  if (input.files && input.files.length > 0) {
    fileEntries = input.files.map((f) => {
      const buf = Buffer.isBuffer(f.content)
        ? f.content
        : Buffer.from(f.content, "utf8");
      return {
        path: f.path.replace(/\\/g, "/").trim(),
        sha256: sha256(buf),
        sizeBytes: buf.byteLength,
      };
    });
    const tree = buildMerkleTree(fileEntries);
    primaryContentHash = tree.root;
  } else if (input.content !== undefined) {
    const buf = Buffer.isBuffer(input.content)
      ? input.content
      : Buffer.from(input.content, "utf8");
    const hash = sha256(buf);
    primaryContentHash = hash;
    fileEntries = [
      {
        path: input.title.trim() || "document.txt",
        sha256: hash,
        sizeBytes: buf.byteLength,
      },
    ];
  } else {
    throw new Error("Either `content` or a non-empty `files` array is required.");
  }

  const merkleTree = buildMerkleTree(fileEntries);
  const issuedAt = new Date().toISOString();
  const certificateId = `vcert_${sha256(
    `${merkleTree.root}:${issuedAt}:${crypto.randomBytes(8).toString("hex")}`
  ).slice(0, 20)}`;

  const payload: VeritasCertificatePayload = {
    version: "veritas-cert-v1",
    certificateId,
    issuedAt,
    title: input.title.trim(),
    author: input.author.trim(),
    contentType: input.contentType ?? "text/plain",
    aiInvolvement: input.aiInvolvement,
    aiModelsUsed: (input.aiModelsUsed ?? []).map((m) => m.trim()).filter(Boolean),
    aiNotes: (input.aiNotes ?? "").trim(),
    contentSha256: primaryContentHash,
    merkleRoot: merkleTree.root,
    fileCount: fileEntries.length,
    files: fileEntries,
    keyId: keyPair.keyId,
  };

  const payloadBytes = Buffer.from(canonicalJson(payload), "utf8");
  const signature = crypto.sign(null, payloadBytes, keyPair.privateKeyPem);

  return {
    payload,
    algorithm: "Ed25519",
    signatureBase64: signature.toString("base64"),
    publicKeyPem: keyPair.publicKeyPem,
  };
}

/**
 * Verifies a Veritas Certificate's Ed25519 signature, Merkle root consistency,
 * and (optionally) compares it against live content or project files.
 */
export function verifyVeritasCertificate(
  certificate: VeritasCertificate,
  options?: {
    content?: string | Buffer;
    files?: Array<{ path: string; content: string | Buffer }>;
    expectedPublicKeyPem?: string;
  }
): VerificationResult {
  const checks: VerificationCheck[] = [];
  const pubKeyToUse = options?.expectedPublicKeyPem ?? certificate.publicKeyPem;

  // 1. Key ID consistency
  const derivedKeyId = `vk_${sha256(pubKeyToUse).slice(0, 16)}`;
  const keyIdMatches = derivedKeyId === certificate.payload.keyId;
  checks.push({
    name: "key_id_binding",
    passed: keyIdMatches,
    detail: keyIdMatches
      ? `Key ID ${derivedKeyId} matches public key.`
      : `Key ID mismatch: expected ${certificate.payload.keyId}, got ${derivedKeyId}.`,
  });

  // 2. Ed25519 signature verification over canonical payload
  let signatureValid = false;
  try {
    const payloadBytes = Buffer.from(canonicalJson(certificate.payload), "utf8");
    const sigBytes = Buffer.from(certificate.signatureBase64, "base64");
    signatureValid = crypto.verify(null, payloadBytes, pubKeyToUse, sigBytes);
  } catch {
    signatureValid = false;
  }
  checks.push({
    name: "ed25519_signature",
    passed: signatureValid,
    detail: signatureValid
      ? "Ed25519 cryptographic signature is valid."
      : "Ed25519 signature verification failed (payload or signature altered).",
  });

  // 3. Internal Merkle root consistency
  let merkleConsistent = false;
  try {
    const rebuilt = buildMerkleTree(certificate.payload.files);
    merkleConsistent =
      rebuilt.root.toLowerCase() === certificate.payload.merkleRoot.toLowerCase() &&
      certificate.payload.files.length === certificate.payload.fileCount;
  } catch {
    merkleConsistent = false;
  }
  checks.push({
    name: "merkle_root_integrity",
    passed: merkleConsistent,
    detail: merkleConsistent
      ? `Merkle root verified across ${certificate.payload.fileCount} file(s).`
      : "Merkle root does not match the certified file manifest.",
  });

  // 4. Optional live content verification
  let contentTampered = false;
  if (options?.content !== undefined) {
    const liveHash = sha256(
      Buffer.isBuffer(options.content)
        ? options.content
        : Buffer.from(options.content, "utf8")
    );
    const matches = liveHash === certificate.payload.contentSha256;
    if (!matches) contentTampered = true;
    checks.push({
      name: "content_sha256_match",
      passed: matches,
      detail: matches
        ? "Live content SHA-256 matches the certified digest exactly."
        : `Content altered! Expected ${certificate.payload.contentSha256.slice(0, 16)}..., got ${liveHash.slice(0, 16)}...`,
    });
  }

  // 5. Optional multi-file project verification
  if (options?.files && options.files.length > 0) {
    const liveEntries: MerkleFileEntry[] = options.files.map((f) => {
      const buf = Buffer.isBuffer(f.content)
        ? f.content
        : Buffer.from(f.content, "utf8");
      return {
        path: f.path.replace(/\\/g, "/").trim(),
        sha256: sha256(buf),
        sizeBytes: buf.byteLength,
      };
    });
    const liveTree = buildMerkleTree(liveEntries);
    const matches =
      liveTree.root.toLowerCase() === certificate.payload.merkleRoot.toLowerCase();
    if (!matches) contentTampered = true;
    checks.push({
      name: "project_merkle_match",
      passed: matches,
      detail: matches
        ? `All ${liveEntries.length} project files match the certified Merkle root.`
        : "One or more project files were added, removed, or modified after certification.",
    });
  }

  const allPassed = checks.every((c) => c.passed);

  let verdict: VerificationResult["verdict"] = "AUTHENTIC";
  let summary = "Certificat authentique et intégrité cryptographique confirmée.";

  if (!signatureValid || !keyIdMatches) {
    verdict = "INVALID_SIGNATURE";
    summary = "Signature cryptographique invalide ou certificat falsifié.";
  } else if (!merkleConsistent || contentTampered) {
    verdict = "TAMPERED";
    summary = "Altération détectée : le contenu ne correspond plus à l'empreinte certifiée.";
  }

  return {
    valid: allPassed,
    verdict,
    certificateId: certificate.payload.certificateId,
    checks,
    summary,
  };
}
