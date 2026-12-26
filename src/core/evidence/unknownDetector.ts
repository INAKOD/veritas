import {
  getDefaultTrainingDataset,
  vectorToArray,
  type VeritasFeatureVector,
} from "@/core/ml";

export interface UnknownPatternReport {
  isOutOfDistribution: boolean;
  oodDistanceScore: number; // standardized distance to nearest known cluster
  nearestKnownCluster: "KNOWN_AUTHENTIC" | "KNOWN_FORGED_AI" | "UNKNOWN_NOVELTY";
  candidateClusterId: string | null;
  note: string;
}

function euclidean(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2;
  return Math.sqrt(s);
}

function computeCentroid(vectors: number[][]): number[] {
  const dim = vectors[0].length;
  const c = Array(dim).fill(0);
  for (const v of vectors) {
    for (let i = 0; i < dim; i++) c[i] += v[i];
  }
  return c.map((x) => x / vectors.length);
}

/**
 * Veritas Unknown Pattern Discovery Engine (Out-of-Distribution / Open-Set Detection).
 * Detects novel signatures that deviate significantly from BOTH known authentic
 * and known forged/AI distributions without blindly assuming every novelty is fraud.
 */
export function detectUnknownPattern(
  features: VeritasFeatureVector
): UnknownPatternReport {
  const ds = getDefaultTrainingDataset();
  const authVecs = ds.filter((s) => s.label === 0).map((s) => vectorToArray(s.features));
  const forgVecs = ds.filter((s) => s.label === 1).map((s) => vectorToArray(s.features));

  const authCentroid = computeCentroid(authVecs);
  const forgCentroid = computeCentroid(forgVecs);

  const x = vectorToArray(features);
  const distAuth = euclidean(x, authCentroid);
  const distForg = euclidean(x, forgCentroid);
  const minDist = Math.min(distAuth, distForg);

  // Typical intra-cluster radius is < 0.72; extreme or contradictory corners exceed 0.88
  const isOutOfDistribution = minDist > 0.88;

  if (isOutOfDistribution) {
    const hashSuffix = Math.round(minDist * 1000) % 900 + 100;
    return {
      isOutOfDistribution: true,
      oodDistanceScore: Number(minDist.toFixed(4)),
      nearestKnownCluster: "UNKNOWN_NOVELTY",
      candidateClusterId: `UNKNOWN_CLUSTER_${hashSuffix}`,
      note: "Anomalie hors-distribution (OOD) : ce profil ne correspond ni aux signatures authentiques connues ni aux générateurs IA répertoriés. Investigation scientifique recommandée (ne pas présumer une fraude automatiquement).",
    };
  }

  return {
    isOutOfDistribution: false,
    oodDistanceScore: Number(minDist.toFixed(4)),
    nearestKnownCluster:
      distAuth <= distForg ? "KNOWN_AUTHENTIC" : "KNOWN_FORGED_AI",
    candidateClusterId: null,
    note: "Profil cohérent avec les distributions connues de Veritas.",
  };
}
