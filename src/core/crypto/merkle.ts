import { sha256 } from "./hash";

export interface MerkleFileEntry {
  path: string;
  sha256: string;
  sizeBytes?: number;
}

export interface MerkleProofStep {
  position: "left" | "right";
  hash: string;
}

export interface MerkleTreeResult {
  root: string;
  leaves: Array<{ path: string; leafHash: string; contentHash: string }>;
  levels: string[][];
}

/**
 * Computes a domain-separated leaf hash binding a file path to its content hash.
 * Uses 0x00 prefix for leaves and 0x01 prefix for internal nodes to prevent
 * second-preimage attacks.
 */
export function hashMerkleLeaf(filePath: string, contentHash: string): string {
  const normalizedPath = filePath.replace(/\\/g, "/").trim();
  return sha256(`0x00:${normalizedPath}:${contentHash.toLowerCase()}`);
}

export function hashMerkleNode(left: string, right: string): string {
  return sha256(`0x01:${left}:${right}`);
}

/**
 * Builds a deterministic binary Merkle tree over one or more files.
 * Entries are sorted by normalized path before hashing.
 */
export function buildMerkleTree(files: MerkleFileEntry[]): MerkleTreeResult {
  if (files.length === 0) {
    throw new Error("Cannot build a Merkle tree from an empty file list.");
  }

  const sorted = [...files].sort((a, b) =>
    a.path.replace(/\\/g, "/").localeCompare(b.path.replace(/\\/g, "/"))
  );

  const leaves = sorted.map((file) => ({
    path: file.path.replace(/\\/g, "/").trim(),
    contentHash: file.sha256.toLowerCase(),
    leafHash: hashMerkleLeaf(file.path, file.sha256),
  }));

  const levels: string[][] = [leaves.map((l) => l.leafHash)];

  while (levels[levels.length - 1].length > 1) {
    const current = levels[levels.length - 1];
    const next: string[] = [];
    for (let i = 0; i < current.length; i += 2) {
      const left = current[i];
      const right = i + 1 < current.length ? current[i + 1] : current[i];
      next.push(hashMerkleNode(left, right));
    }
    levels.push(next);
  }

  return {
    root: levels[levels.length - 1][0],
    leaves,
    levels,
  };
}

/**
 * Generates an inclusion proof for a specific file path in a built Merkle tree.
 */
export function getMerkleProof(
  tree: MerkleTreeResult,
  filePath: string
): MerkleProofStep[] {
  const normalized = filePath.replace(/\\/g, "/").trim();
  let index = tree.leaves.findIndex((l) => l.path === normalized);
  if (index === -1) {
    throw new Error(`File "${normalized}" not found in Merkle tree.`);
  }

  const proof: MerkleProofStep[] = [];
  for (let levelIdx = 0; levelIdx < tree.levels.length - 1; levelIdx++) {
    const level = tree.levels[levelIdx];
    const isRightNode = index % 2 === 1;
    const siblingIndex = isRightNode ? index - 1 : index + 1;
    const siblingHash =
      siblingIndex < level.length ? level[siblingIndex] : level[index];

    proof.push({
      position: isRightNode ? "left" : "right",
      hash: siblingHash,
    });
    index = Math.floor(index / 2);
  }

  return proof;
}

/**
 * Mathematically verifies that a file (path + sha256) belongs to a sealed Merkle root.
 */
export function verifyMerkleProof(
  filePath: string,
  contentHash: string,
  proof: MerkleProofStep[],
  expectedRoot: string
): boolean {
  let currentHash = hashMerkleLeaf(filePath, contentHash);
  for (const step of proof) {
    currentHash =
      step.position === "left"
        ? hashMerkleNode(step.hash, currentHash)
        : hashMerkleNode(currentHash, step.hash);
  }
  return currentHash.toLowerCase() === expectedRoot.toLowerCase();
}
