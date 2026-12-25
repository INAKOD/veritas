export interface VeritasFeatureVector {
  cryptoValid: number; // 1 = valid, 0 = missing/invalid
  fftAnomaly: number; // 0..1
  elaTamper: number; // 0..1
  textAiLikelihood: number; // 0..1
  benfordAnomaly: number; // 0..1
  spoofRisk: number; // 0..1
}

export interface LabeledVeritasSample {
  id?: string;
  features: VeritasFeatureVector;
  /** 1 = tampered / forged / spoofed, 0 = authentic */
  label: 0 | 1;
}

export interface ConfusionMatrix {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
}

export interface TrainedMetaModel {
  version: string;
  featureNames: Array<keyof VeritasFeatureVector>;
  weights: number[];
  bias: number;
  epochs: number;
  learningRate: number;
  l2Lambda: number;
  sampleCount: number;
  finalLoss: number;
  metrics: {
    accuracy: number;
    precision: number;
    recall: number;
    f1Score: number;
    rocAuc: number;
    confusionMatrix: ConfusionMatrix;
  };
}

export interface MetaPrediction {
  tamperProbability: number; // 0..1
  authenticityScore: number; // 0..100
  predictedClass: "AUTHENTIC" | "FORGED_OR_AI";
}

export const FEATURE_NAMES: Array<keyof VeritasFeatureVector> = [
  "cryptoValid",
  "fftAnomaly",
  "elaTamper",
  "textAiLikelihood",
  "benfordAnomaly",
  "spoofRisk",
];

function sigmoid(z: number): number {
  const clamped = Math.max(-30, Math.min(30, z));
  return 1 / (1 + Math.exp(-clamped));
}

export function vectorToArray(f: VeritasFeatureVector): number[] {
  return [
    f.cryptoValid,
    f.fftAnomaly,
    f.elaTamper,
    f.textAiLikelihood,
    f.benfordAnomaly,
    f.spoofRisk,
  ];
}

/**
 * Built-in balanced benchmark dataset (32 samples: 16 authentic, 16 forged/AI/spoofed)
 * used for training & calibrating the Veritas Meta-Model.
 */
export function getDefaultTrainingDataset(): LabeledVeritasSample[] {
  const authentic: VeritasFeatureVector[] = [
    { cryptoValid: 1, fftAnomaly: 0.05, elaTamper: 0.04, textAiLikelihood: 0.12, benfordAnomaly: 0.06, spoofRisk: 0.0 },
    { cryptoValid: 1, fftAnomaly: 0.08, elaTamper: 0.09, textAiLikelihood: 0.18, benfordAnomaly: 0.10, spoofRisk: 0.05 },
    { cryptoValid: 1, fftAnomaly: 0.02, elaTamper: 0.06, textAiLikelihood: 0.15, benfordAnomaly: 0.08, spoofRisk: 0.0 },
    { cryptoValid: 1, fftAnomaly: 0.12, elaTamper: 0.11, textAiLikelihood: 0.22, benfordAnomaly: 0.12, spoofRisk: 0.10 },
    { cryptoValid: 1, fftAnomaly: 0.04, elaTamper: 0.03, textAiLikelihood: 0.09, benfordAnomaly: 0.05, spoofRisk: 0.0 },
    { cryptoValid: 1, fftAnomaly: 0.15, elaTamper: 0.14, textAiLikelihood: 0.25, benfordAnomaly: 0.18, spoofRisk: 0.08 },
    { cryptoValid: 1, fftAnomaly: 0.06, elaTamper: 0.07, textAiLikelihood: 0.19, benfordAnomaly: 0.09, spoofRisk: 0.02 },
    { cryptoValid: 1, fftAnomaly: 0.10, elaTamper: 0.12, textAiLikelihood: 0.28, benfordAnomaly: 0.14, spoofRisk: 0.05 },
    { cryptoValid: 0.5, fftAnomaly: 0.05, elaTamper: 0.05, textAiLikelihood: 0.14, benfordAnomaly: 0.07, spoofRisk: 0.0 },
    { cryptoValid: 0.5, fftAnomaly: 0.09, elaTamper: 0.08, textAiLikelihood: 0.20, benfordAnomaly: 0.11, spoofRisk: 0.05 },
    { cryptoValid: 0.5, fftAnomaly: 0.04, elaTamper: 0.10, textAiLikelihood: 0.16, benfordAnomaly: 0.09, spoofRisk: 0.0 },
    { cryptoValid: 0.5, fftAnomaly: 0.11, elaTamper: 0.07, textAiLikelihood: 0.21, benfordAnomaly: 0.12, spoofRisk: 0.04 },
    { cryptoValid: 1, fftAnomaly: 0.03, elaTamper: 0.05, textAiLikelihood: 0.11, benfordAnomaly: 0.04, spoofRisk: 0.0 },
    { cryptoValid: 1, fftAnomaly: 0.07, elaTamper: 0.08, textAiLikelihood: 0.17, benfordAnomaly: 0.08, spoofRisk: 0.03 },
    { cryptoValid: 0.5, fftAnomaly: 0.06, elaTamper: 0.09, textAiLikelihood: 0.23, benfordAnomaly: 0.15, spoofRisk: 0.02 },
    { cryptoValid: 1, fftAnomaly: 0.14, elaTamper: 0.10, textAiLikelihood: 0.26, benfordAnomaly: 0.13, spoofRisk: 0.06 },
  ];

  const forged: VeritasFeatureVector[] = [
    { cryptoValid: 0, fftAnomaly: 0.72, elaTamper: 0.85, textAiLikelihood: 0.78, benfordAnomaly: 0.80, spoofRisk: 0.65 },
    { cryptoValid: 0, fftAnomaly: 0.65, elaTamper: 0.78, textAiLikelihood: 0.82, benfordAnomaly: 0.75, spoofRisk: 0.20 },
    { cryptoValid: 0, fftAnomaly: 0.85, elaTamper: 0.40, textAiLikelihood: 0.30, benfordAnomaly: 0.10, spoofRisk: 0.90 },
    { cryptoValid: 0, fftAnomaly: 0.20, elaTamper: 0.92, textAiLikelihood: 0.45, benfordAnomaly: 0.25, spoofRisk: 0.10 },
    { cryptoValid: 0, fftAnomaly: 0.15, elaTamper: 0.18, textAiLikelihood: 0.91, benfordAnomaly: 0.88, spoofRisk: 0.05 },
    { cryptoValid: 0, fftAnomaly: 0.55, elaTamper: 0.68, textAiLikelihood: 0.74, benfordAnomaly: 0.62, spoofRisk: 0.50 },
    { cryptoValid: 0, fftAnomaly: 0.80, elaTamper: 0.75, textAiLikelihood: 0.60, benfordAnomaly: 0.70, spoofRisk: 0.85 },
    { cryptoValid: 0, fftAnomaly: 0.30, elaTamper: 0.84, textAiLikelihood: 0.80, benfordAnomaly: 0.68, spoofRisk: 0.15 },
    { cryptoValid: 0.5, fftAnomaly: 0.78, elaTamper: 0.82, textAiLikelihood: 0.76, benfordAnomaly: 0.72, spoofRisk: 0.70 },
    { cryptoValid: 0.5, fftAnomaly: 0.88, elaTamper: 0.55, textAiLikelihood: 0.40, benfordAnomaly: 0.30, spoofRisk: 0.85 },
    { cryptoValid: 0.5, fftAnomaly: 0.25, elaTamper: 0.88, textAiLikelihood: 0.85, benfordAnomaly: 0.79, spoofRisk: 0.20 },
    { cryptoValid: 0, fftAnomaly: 0.10, elaTamper: 0.12, textAiLikelihood: 0.89, benfordAnomaly: 0.92, spoofRisk: 0.05 },
    { cryptoValid: 0, fftAnomaly: 0.90, elaTamper: 0.90, textAiLikelihood: 0.95, benfordAnomaly: 0.95, spoofRisk: 0.95 },
    { cryptoValid: 0, fftAnomaly: 0.62, elaTamper: 0.71, textAiLikelihood: 0.69, benfordAnomaly: 0.64, spoofRisk: 0.55 },
    { cryptoValid: 0.5, fftAnomaly: 0.70, elaTamper: 0.79, textAiLikelihood: 0.83, benfordAnomaly: 0.81, spoofRisk: 0.40 },
    { cryptoValid: 0, fftAnomaly: 0.48, elaTamper: 0.76, textAiLikelihood: 0.77, benfordAnomaly: 0.74, spoofRisk: 0.35 },
  ];

  return [
    ...authentic.map((features, i) => ({ id: `auth_${i + 1}`, features, label: 0 as const })),
    ...forged.map((features, i) => ({ id: `forg_${i + 1}`, features, label: 1 as const })),
  ];
}

function computeRocAuc(probs: number[], labels: number[]): number {
  let posTotal = 0;
  let negTotal = 0;
  for (const l of labels) {
    if (l === 1) posTotal++;
    else negTotal++;
  }
  if (posTotal === 0 || negTotal === 0) return 1;

  let wins = 0;
  for (let i = 0; i < labels.length; i++) {
    if (labels[i] !== 1) continue;
    for (let j = 0; j < labels.length; j++) {
      if (labels[j] !== 0) continue;
      if (probs[i] > probs[j]) wins += 1;
      else if (probs[i] === probs[j]) wins += 0.5;
    }
  }
  return wins / (posTotal * negTotal);
}

/**
 * Trains an L2-regularized Logistic Regression Meta-Classifier using batch gradient descent.
 */
export function trainVeritasMetaModel(
  dataset: LabeledVeritasSample[],
  options?: { epochs?: number; learningRate?: number; l2Lambda?: number }
): TrainedMetaModel {
  if (dataset.length < 4) {
    throw new Error("Training dataset requires at least 4 labeled samples.");
  }

  const epochs = Math.max(10, Math.min(2000, options?.epochs ?? 300));
  const learningRate = options?.learningRate ?? 0.35;
  const l2Lambda = options?.l2Lambda ?? 0.01;
  const dim = FEATURE_NAMES.length;

  const weights = Array(dim).fill(0);
  let bias = 0;
  let finalLoss = 0;

  const X = dataset.map((s) => vectorToArray(s.features));
  const y = dataset.map((s) => s.label);
  const n = dataset.length;

  for (let epoch = 0; epoch < epochs; epoch++) {
    const gradW = Array(dim).fill(0);
    let gradB = 0;
    let loss = 0;

    for (let i = 0; i < n; i++) {
      let z = bias;
      for (let j = 0; j < dim; j++) z += weights[j] * X[i][j];
      const p = sigmoid(z);
      const err = p - y[i];
      loss += -(y[i] * Math.log(p + 1e-12) + (1 - y[i]) * Math.log(1 - p + 1e-12));
      for (let j = 0; j < dim; j++) gradW[j] += err * X[i][j];
      gradB += err;
    }

    let l2Term = 0;
    for (let j = 0; j < dim; j++) {
      l2Term += weights[j] * weights[j];
      weights[j] -= learningRate * (gradW[j] / n + l2Lambda * weights[j]);
    }
    bias -= learningRate * (gradB / n);
    finalLoss = loss / n + 0.5 * l2Lambda * l2Term;
  }

  // Evaluate metrics on dataset
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  const probs: number[] = [];

  for (let i = 0; i < n; i++) {
    let z = bias;
    for (let j = 0; j < dim; j++) z += weights[j] * X[i][j];
    const p = sigmoid(z);
    probs.push(p);
    const pred = p >= 0.5 ? 1 : 0;
    if (pred === 1 && y[i] === 1) tp++;
    else if (pred === 1 && y[i] === 0) fp++;
    else if (pred === 0 && y[i] === 0) tn++;
    else fn++;
  }

  const accuracy = (tp + tn) / n;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1Score =
    precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const rocAuc = computeRocAuc(probs, y);

  return {
    version: `veritas-meta-v1.${epochs}`,
    featureNames: FEATURE_NAMES,
    weights: weights.map((w) => Number(w.toFixed(4))),
    bias: Number(bias.toFixed(4)),
    epochs,
    learningRate,
    l2Lambda,
    sampleCount: n,
    finalLoss: Number(finalLoss.toFixed(5)),
    metrics: {
      accuracy: Number(accuracy.toFixed(4)),
      precision: Number(precision.toFixed(4)),
      recall: Number(recall.toFixed(4)),
      f1Score: Number(f1Score.toFixed(4)),
      rocAuc: Number(rocAuc.toFixed(4)),
      confusionMatrix: { tp, fp, tn, fn },
    },
  };
}

/**
 * Runs inference with a trained Veritas Meta-Model.
 */
export function predictWithMetaModel(
  model: TrainedMetaModel,
  features: VeritasFeatureVector
): MetaPrediction {
  const x = vectorToArray(features);
  let z = model.bias;
  for (let i = 0; i < model.weights.length; i++) {
    z += model.weights[i] * x[i];
  }
  const tamperProbability = Number(sigmoid(z).toFixed(4));
  const authenticityScore = Math.round((1 - tamperProbability) * 100);
  return {
    tamperProbability,
    authenticityScore,
    predictedClass: tamperProbability >= 0.5 ? "FORGED_OR_AI" : "AUTHENTIC",
  };
}
