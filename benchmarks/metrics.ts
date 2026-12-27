export function summarize(cases: { expected: boolean; predicted: boolean; operation: string }[]) {
  const positives = cases.filter(c => c.expected);
  const negatives = cases.filter(c => !c.expected);
  if (!positives.length || !negatives.length) throw new Error("Both classes required");
  const tp = positives.filter(c => c.predicted).length;
  const fp = negatives.filter(c => c.predicted).length;
  const fn = positives.length - tp, tn = negatives.length - fp;
  const metrics = { tp, fp, tn, fn, recall: tp / positives.length,
    falsePositiveRate: fp / negatives.length, precision: tp + fp ? tp / (tp + fp) : null,
    f1: 2 * tp / (2 * tp + fp + fn) };
  const breakdown = [...new Set(cases.map(c => c.operation))].map(operation => {
    const group = cases.filter(c => c.operation === operation);
    return { operation, total: group.length, correct: group.filter(c => c.predicted === c.expected).length };
  });
  return { metrics, breakdown };
}
