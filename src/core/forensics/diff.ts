import { sha256 } from "@/core/crypto";
import { analyzeTextForensics, extractNumbersFromText } from "./textStats_helpers";

export interface ProvenanceDiffResult {
  identical: boolean;
  originalSha256: string;
  modifiedSha256: string;
  originalWordCount: number;
  modifiedWordCount: number;
  addedTokens: string[];
  removedTokens: string[];
  changeRatio: number; // 0..1
  numericChanges: {
    addedNumbers: number[];
    removedNumbers: number[];
    numbersAltered: boolean;
  };
  aiShift: {
    originalAiScore: number;
    modifiedAiScore: number;
    delta: number;
    aiRewriteSuspected: boolean;
  };
  verdict: "UNCHANGED" | "MINOR_EDIT" | "SUBSTANTIAL_EDIT" | "CRITICAL_NUMERIC_OR_AI_REWRITE";
  summary: string;
}

function tokenizeWords(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}'-]+/gu) ?? [];
}

/**
 * Compares an original document against a modified version to detect exact
 * token diffs, altered numeric values, SHA-256 divergence, and AI rewrite shifts.
 */
export function analyzeProvenanceDiff(
  originalText: string,
  modifiedText: string
): ProvenanceDiffResult {
  const originalSha256 = sha256(originalText);
  const modifiedSha256 = sha256(modifiedText);
  const identical = originalSha256 === modifiedSha256;

  const origTokens = tokenizeWords(originalText);
  const modTokens = tokenizeWords(modifiedText);

  const origCounts = new Map<string, number>();
  for (const t of origTokens) origCounts.set(t, (origCounts.get(t) ?? 0) + 1);
  const modCounts = new Map<string, number>();
  for (const t of modTokens) modCounts.set(t, (modCounts.get(t) ?? 0) + 1);

  const addedTokens: string[] = [];
  const removedTokens: string[] = [];

  for (const [tok, count] of modCounts.entries()) {
    const diff = count - (origCounts.get(tok) ?? 0);
    if (diff > 0) addedTokens.push(tok);
  }
  for (const [tok, count] of origCounts.entries()) {
    const diff = count - (modCounts.get(tok) ?? 0);
    if (diff > 0) removedTokens.push(tok);
  }

  const unionSize = new Set([...origTokens, ...modTokens]).size;
  const changedUnique = new Set([...addedTokens, ...removedTokens]).size;
  const changeRatio =
    unionSize > 0 ? Number((changedUnique / unionSize).toFixed(4)) : 0;

  const origNums = extractNumbersFromText(originalText);
  const modNums = extractNumbersFromText(modifiedText);
  const addedNumbers = modNums.filter((n) => !origNums.includes(n));
  const removedNumbers = origNums.filter((n) => !modNums.includes(n));
  const numbersAltered = addedNumbers.length > 0 || removedNumbers.length > 0;

  const origStats = analyzeTextForensics(originalText);
  const modStats = analyzeTextForensics(modifiedText);
  const delta = modStats.aiLikelihoodScore - origStats.aiLikelihoodScore;
  const aiRewriteSuspected = delta >= 18 && modStats.aiLikelihoodScore >= 55;

  let verdict: ProvenanceDiffResult["verdict"] = "UNCHANGED";
  let summary = "Les deux versions sont rigoureusement identiques au bit près.";

  if (!identical) {
    if (numbersAltered || aiRewriteSuspected) {
      verdict = "CRITICAL_NUMERIC_OR_AI_REWRITE";
      summary = numbersAltered
        ? "Alerte critique : des valeurs numériques ont été modifiées entre les deux versions."
        : "Alerte réécriture IA : forte hausse du score statistique IA après modification.";
    } else if (changeRatio >= 0.3) {
      verdict = "SUBSTANTIAL_EDIT";
      summary = `Modification substantielle détectée (${(changeRatio * 100).toFixed(1)}% de vocabulaire modifié).`;
    } else {
      verdict = "MINOR_EDIT";
      summary = `Modification mineure détectée (${(changeRatio * 100).toFixed(1)}% de vocabulaire modifié).`;
    }
  }

  return {
    identical,
    originalSha256,
    modifiedSha256,
    originalWordCount: origTokens.length,
    modifiedWordCount: modTokens.length,
    addedTokens: addedTokens.slice(0, 50),
    removedTokens: removedTokens.slice(0, 50),
    changeRatio,
    numericChanges: {
      addedNumbers,
      removedNumbers,
      numbersAltered,
    },
    aiShift: {
      originalAiScore: origStats.aiLikelihoodScore,
      modifiedAiScore: modStats.aiLikelihoodScore,
      delta,
      aiRewriteSuspected,
    },
    verdict,
    summary,
  };
}
