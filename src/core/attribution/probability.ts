export interface ConditionalFamilyAttribution {
  /** Strictly conditional: P(Family = f | AI_Involved, Evidence) */
  topFamily: string;
  conditionalProbabilities: Record<string, number>;
  isIndeterminate: boolean;
  confidenceMargin: number;
  note: string;
}

export interface SeparatedAiProbabilities {
  /** P(AI_Generated_or_Substantially_Modified | X) in 0..100 */
  aiGenerationLikelihood: number;
  /** P(AI_Assisted | X) in 0..100 */
  aiAssistedLikelihood: number;
  /** Estimated share of AI-originated content in 0..100% */
  aiContentRatioPercent: number;
  /** Strictly separated conditional attribution P(Family | AI, X) */
  conditionalAttribution: ConditionalFamilyAttribution;
}

/**
 * Computes strictly separated probabilities:
 * 1) AI Generation Likelihood (origin / substantial modification by AI)
 * 2) AI Assisted Likelihood (partial AI editing / assistance)
 * 3) AI Content Ratio (%)
 * 4) Conditional Family Attribution P(Family | AI, X) with mandatory INDETERMINATE guard
 *    whenever AI evidence is too weak or family scores are too close to separate reliably.
 */
export function computeSeparatedProbabilities(params: {
  aiGenerationLikelihood: number; // 0..100
  aiAssistedLikelihood: number; // 0..100
  aiContentRatioPercent?: number; // 0..100
  rawFamilyScores: Record<string, number>; // non-negative unnormalized scores per family
}): SeparatedAiProbabilities {
  const gen = Math.round(Math.max(0, Math.min(100, params.aiGenerationLikelihood)));
  const assisted = Math.round(
    Math.max(0, Math.min(100, params.aiAssistedLikelihood))
  );
  const ratio = Math.round(
    Math.max(
      0,
      Math.min(
        100,
        params.aiContentRatioPercent ?? Math.round(gen * 0.75 + assisted * 0.25)
      )
    )
  );

  // Normalize raw family scores into conditional distribution P(Family = f | AI, X)
  const entries = Object.entries(params.rawFamilyScores).map(([k, v]) => [
    k,
    Math.max(0, v),
  ] as const);
  const totalScore = entries.reduce((acc, [, v]) => acc + v, 0);

  const conditionalProbabilities: Record<string, number> = {};
  if (totalScore > 1e-9) {
    for (const [family, score] of entries) {
      conditionalProbabilities[family] = Number((score / totalScore).toFixed(4));
    }
  } else {
    for (const [family] of entries) {
      conditionalProbabilities[family] = 0;
    }
  }

  const sorted = Object.entries(conditionalProbabilities).sort(
    (a, b) => b[1] - a[1]
  );
  const top = sorted[0] ?? ["INDETERMINATE", 0];
  const second = sorted[1] ?? ["NONE", 0];
  const margin = Number((top[1] - second[1]).toFixed(4));

  // Mandatory INDETERMINATE guard: never fabricate a model attribution when evidence is weak
  const weakAiSignal = gen < 35 && assisted < 45;
  const lowTopConfidence = top[1] < 0.42;
  const ambiguousMargin = margin < 0.08;

  const isIndeterminate =
    totalScore <= 1e-9 || weakAiSignal || lowTopConfidence || ambiguousMargin;

  let topFamily = isIndeterminate ? "INDETERMINATE" : top[0];
  let note =
    "Attribution conditionnelle P(Famille | IA) : à interpréter uniquement si l'origine IA est confirmée.";

  if (isIndeterminate) {
    topFamily = "INDETERMINATE";
    if (weakAiSignal) {
      note =
        "INDETERMINATE : probabilité d'origine IA trop faible pour attribuer une famille de modèle de façon fiable.";
    } else if (ambiguousMargin || lowTopConfidence) {
      note =
        "INDETERMINATE : les signatures entre plusieurs familles de modèles sont trop proches pour trancher sans risque de faux positif.";
    }
  }

  return {
    aiGenerationLikelihood: gen,
    aiAssistedLikelihood: assisted,
    aiContentRatioPercent: ratio,
    conditionalAttribution: {
      topFamily,
      conditionalProbabilities,
      isIndeterminate,
      confidenceMargin: margin,
      note,
    },
  };
}
