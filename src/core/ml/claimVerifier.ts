export interface ClaimVerificationResult {
  claim: string;
  verdict: "SUPPORTED" | "CONTRADICTED" | "UNVERIFIED";
  confidence: number; // 0..100
  bestSourceIndex: number | null;
  lexicalOverlap: number; // 0..1
  numericConflicts: Array<{ claimNumber: string; sourceNumbers: string[] }>;
  negationConflict: boolean;
  explanation: string;
}

const STOPWORDS = new Set([
  "le", "la", "les", "un", "une", "des", "du", "de", "d", "et", "ou", "en",
  "au", "aux", "pour", "par", "avec", "sur", "dans", "est", "sont", "a", "ont",
  "the", "a", "an", "of", "in", "on", "to", "for", "and", "or", "is", "are", "was", "were",
]);

const NEGATION_TOKENS = new Set([
  "ne", "pas", "jamais", "aucun", "aucune", "sans", "faux", "fausse", "non",
  "not", "never", "no", "false", "neither", "nor", "denied", "refuted",
]);

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(
    (t) => t.length > 1 && !STOPWORDS.has(t)
  );
}

function extractNumericTokens(text: string): string[] {
  return (text.match(/\b\d+(?:[.,]\d+)?\b/g) ?? []).map((n) =>
    n.replace(",", ".")
  );
}

function hasNegation(text: string): boolean {
  const words = text.toLowerCase().match(/[\p{L}]+/gu) ?? [];
  return words.some((w) => NEGATION_TOKENS.has(w));
}

/**
 * Lightweight deterministic NLI / Fact-Coherence verifier:
 * Compares a factual claim against reference sources via lexical overlap,
 * numeric/date consistency checks, and polarity/negation contradiction detection.
 */
export function verifyClaimAgainstSources(
  claim: string,
  sources: string[]
): ClaimVerificationResult {
  if (!claim.trim()) {
    throw new Error("Claim cannot be empty.");
  }
  if (sources.length === 0) {
    return {
      claim,
      verdict: "UNVERIFIED",
      confidence: 0,
      bestSourceIndex: null,
      lexicalOverlap: 0,
      numericConflicts: [],
      negationConflict: false,
      explanation: "Aucune source de référence fournie pour vérifier l'affirmation.",
    };
  }

  const claimTokens = new Set(tokenize(claim));
  const claimNums = extractNumericTokens(claim);
  const claimNeg = hasNegation(claim);

  let bestIdx = 0;
  let bestOverlap = -1;

  for (let i = 0; i < sources.length; i++) {
    const srcTokens = new Set(tokenize(sources[i]));
    let hits = 0;
    for (const t of claimTokens) {
      if (srcTokens.has(t)) hits++;
    }
    const overlap = claimTokens.size > 0 ? hits / claimTokens.size : 0;
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      bestIdx = i;
    }
  }

  const bestSource = sources[bestIdx];
  const srcNums = extractNumericTokens(bestSource);
  const srcNeg = hasNegation(bestSource);

  const numericConflicts: Array<{ claimNumber: string; sourceNumbers: string[] }> =
    [];
  if (claimNums.length > 0 && srcNums.length > 0) {
    for (const cn of claimNums) {
      if (!srcNums.includes(cn)) {
        numericConflicts.push({ claimNumber: cn, sourceNumbers: srcNums });
      }
    }
  }

  const negationConflict = bestOverlap >= 0.35 && claimNeg !== srcNeg;

  let verdict: ClaimVerificationResult["verdict"] = "UNVERIFIED";
  let confidence = Math.round(bestOverlap * 100);
  let explanation =
    "Recoupement insuffisant avec les sources fournies pour conclure.";

  if (bestOverlap < 0.25) {
    verdict = "UNVERIFIED";
    confidence = Math.round((1 - bestOverlap) * 50);
    explanation =
      "L'affirmation ne recoupe pas suffisamment les sources de référence.";
  } else if (numericConflicts.length > 0) {
    verdict = "CONTRADICTED";
    confidence = Math.min(96, Math.round(65 + bestOverlap * 30));
    explanation = `Contradiction numérique détectée : le chiffre "${numericConflicts[0].claimNumber}" ne correspond pas aux sources (${srcNums.join(", ")}).`;
  } else if (negationConflict) {
    verdict = "CONTRADICTED";
    confidence = Math.min(92, Math.round(60 + bestOverlap * 30));
    explanation =
      "Contradiction de polarité (négation) détectée entre l'affirmation et la source de référence.";
  } else if (bestOverlap >= 0.45) {
    verdict = "SUPPORTED";
    confidence = Math.min(98, Math.round(55 + bestOverlap * 43));
    explanation =
      "Affirmation cohérente et soutenue par la source de référence la plus proche.";
  }

  return {
    claim,
    verdict,
    confidence,
    bestSourceIndex: bestIdx,
    lexicalOverlap: Number(bestOverlap.toFixed(4)),
    numericConflicts,
    negationConflict,
    explanation,
  };
}
