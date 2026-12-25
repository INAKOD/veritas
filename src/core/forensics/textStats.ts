export interface TextForensicsResult {
  charCount: number;
  wordCount: number;
  sentenceCount: number;
  charEntropy: number; // Shannon entropy H(X) in bits/char
  tokenEntropy: number; // Shannon entropy H(W) in bits/token
  typeTokenRatio: number; // vocabulary richness (0..1)
  burstiness: number; // sentence length CV = std / mean
  repetitionRate: number; // repeated 3-gram ratio (0..1)
  pseudoPerplexity: number; // exp(tokenEntropy)
  aiLikelihoodScore: number; // 0..100 (higher = more likely AI-generated)
  humanAuthenticityScore: number; // 100 - aiLikelihoodScore
  signals: string[];
}

/**
 * Computes Shannon Entropy H(X) = -sum(p_i * log2(p_i)) over an array of symbols.
 */
export function shannonEntropy(symbols: string[]): number {
  if (symbols.length === 0) return 0;
  const freq = new Map<string, number>();
  for (const s of symbols) {
    freq.set(s, (freq.get(s) ?? 0) + 1);
  }
  const n = symbols.length;
  let h = 0;
  for (const count of freq.values()) {
    const p = count / n;
    h -= p * Math.log2(p);
  }
  return h;
}

/**
 * Performs statistical & information-theoretic forensics on text:
 * Shannon Entropy, Burstiness, Type-Token Ratio, N-gram repetition, and pseudo-perplexity.
 */
export function analyzeTextForensics(text: string): TextForensicsResult {
  const cleaned = text.trim();
  const chars = [...cleaned];
  const words = (cleaned.toLowerCase().match(/[\p{L}\p{N}'-]+/gu) ?? []);
  const sentences = cleaned
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const charEntropy = shannonEntropy(chars);
  const tokenEntropy = shannonEntropy(words);
  const uniqueWords = new Set(words).size;
  const typeTokenRatio = words.length > 0 ? uniqueWords / words.length : 0;

  // Sentence length burstiness (Coefficient of Variation = sigma / mu)
  const sentenceLengths = sentences.map(
    (s) => (s.match(/[\p{L}\p{N}'-]+/gu) ?? []).length
  );
  const meanLen =
    sentenceLengths.reduce((a, b) => a + b, 0) /
    Math.max(1, sentenceLengths.length);
  const variance =
    sentenceLengths.reduce((a, b) => a + (b - meanLen) ** 2, 0) /
    Math.max(1, sentenceLengths.length);
  const burstiness = meanLen > 0 ? Math.sqrt(variance) / meanLen : 0;

  // 3-gram repetition rate
  let repeatedTrigrams = 0;
  const seenTrigrams = new Set<string>();
  const totalTrigrams = Math.max(0, words.length - 2);
  for (let i = 0; i < totalTrigrams; i++) {
    const tri = `${words[i]} ${words[i + 1]} ${words[i + 2]}`;
    if (seenTrigrams.has(tri)) repeatedTrigrams++;
    else seenTrigrams.add(tri);
  }
  const repetitionRate =
    totalTrigrams > 0 ? repeatedTrigrams / totalTrigrams : 0;

  // Pseudo-perplexity based on empirical token entropy
  const pseudoPerplexity = Math.pow(2, tokenEntropy);

  // Heuristic statistical AI likelihood score (explicitly probabilistic)
  const signals: string[] = [];
  let aiScore = 30; // neutral prior

  if (sentences.length >= 3) {
    if (burstiness < 0.28) {
      aiScore += 28;
      signals.push(
        `Faible burstiness (${burstiness.toFixed(2)}) : longueurs de phrases très uniformes (profil typique LLM).`
      );
    } else if (burstiness > 0.55) {
      aiScore -= 18;
      signals.push(
        `Forte burstiness (${burstiness.toFixed(2)}) : rythme de phrases varié (profil typique humain).`
      );
    }
  } else {
    signals.push(
      "Texte court (< 3 phrases) : l'analyse statistique de burstiness est indicative."
    );
  }

  if (words.length >= 25) {
    if (repetitionRate > 0.12) {
      aiScore += 20;
      signals.push(
        `Taux de répétition 3-gram élevé (${(repetitionRate * 100).toFixed(1)}%).`
      );
    }
    if (typeTokenRatio < 0.48) {
      aiScore += 14;
      signals.push(
        `Richesse lexicale modérée (TTR ${(typeTokenRatio * 100).toFixed(1)}%).`
      );
    } else if (typeTokenRatio > 0.72) {
      aiScore -= 10;
      signals.push(
        `Richesse lexicale élevée (TTR ${(typeTokenRatio * 100).toFixed(1)}%).`
      );
    }
  }

  if (charEntropy < 3.4 && cleaned.length > 40) {
    aiScore += 12;
    signals.push(
      `Entropie de Shannon basse (${charEntropy.toFixed(2)} bits/caractère).`
    );
  }

  const aiLikelihoodScore = Math.round(Math.min(98, Math.max(2, aiScore)));

  return {
    charCount: chars.length,
    wordCount: words.length,
    sentenceCount: sentences.length,
    charEntropy: Number(charEntropy.toFixed(3)),
    tokenEntropy: Number(tokenEntropy.toFixed(3)),
    typeTokenRatio: Number(typeTokenRatio.toFixed(4)),
    burstiness: Number(burstiness.toFixed(3)),
    repetitionRate: Number(repetitionRate.toFixed(4)),
    pseudoPerplexity: Number(pseudoPerplexity.toFixed(2)),
    aiLikelihoodScore,
    humanAuthenticityScore: 100 - aiLikelihoodScore,
    signals,
  };
}
