import {
  getDefaultTrainingDataset,
  type LabeledVeritasSample,
  type VeritasFeatureVector,
} from "./metaModel";

let activeDataset: LabeledVeritasSample[] = getDefaultTrainingDataset();

function clamp01(v: number): number {
  return Number(Math.max(0, Math.min(1, v)).toFixed(4));
}

export function getActiveDataset(): LabeledVeritasSample[] {
  return activeDataset;
}

export function resetActiveDataset(): LabeledVeritasSample[] {
  activeDataset = getDefaultTrainingDataset();
  return activeDataset;
}

export function ingestDatasetSamples(
  samples: LabeledVeritasSample[]
): { added: number; total: number; authenticCount: number; forgedCount: number } {
  const stamped = samples.map((s, idx) => ({
    id: s.id ?? `custom_${Date.now()}_${idx}`,
    features: s.features,
    label: s.label,
  }));
  activeDataset = [...activeDataset, ...stamped];
  return getDatasetSummary(activeDataset, stamped.length);
}

/**
 * Deterministically augments a dataset by generating mild perturbation variants
 * (+/- jitter on continuous forensic scores) to improve meta-model generalization.
 */
export function augmentDataset(
  samples: LabeledVeritasSample[],
  multiplier = 1
): LabeledVeritasSample[] {
  const copies = Math.max(1, Math.min(5, multiplier));
  const augmented: LabeledVeritasSample[] = [];

  for (let c = 0; c < copies; c++) {
    const delta = (c % 2 === 0 ? 1 : -1) * (0.02 + c * 0.01);
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const f: VeritasFeatureVector = {
        cryptoValid: s.features.cryptoValid,
        fftAnomaly: clamp01(s.features.fftAnomaly + delta),
        elaTamper: clamp01(s.features.elaTamper - delta * 0.8),
        textAiLikelihood: clamp01(s.features.textAiLikelihood + delta * 0.6),
        benfordAnomaly: clamp01(s.features.benfordAnomaly - delta * 0.5),
        spoofRisk: clamp01(s.features.spoofRisk + delta * 0.7),
      };
      augmented.push({
        id: `${s.id ?? `s${i}`}_aug${c + 1}`,
        features: f,
        label: s.label,
      });
    }
  }

  return augmented;
}

export function getDatasetSummary(
  ds: LabeledVeritasSample[] = activeDataset,
  added = 0
) {
  const authenticCount = ds.filter((s) => s.label === 0).length;
  const forgedCount = ds.filter((s) => s.label === 1).length;
  return {
    added,
    total: ds.length,
    authenticCount,
    forgedCount,
  };
}
