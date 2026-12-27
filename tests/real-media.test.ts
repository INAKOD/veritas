import { expect, it } from "vitest";
import { summarize } from "../benchmarks/metrics";
import photos from "../benchmarks/photos.json";

it("pins ten distinct originals", () => {
  const hashes = Object.values(photos);
  expect(hashes).toHaveLength(10);
  expect(new Set(hashes).size).toBe(10);
  for (const hash of hashes) expect(hash).toMatch(/^[a-f0-9]{64}$/);
});

it("includes missed links and false matches in separate denominators", () => {
  const { metrics, breakdown } = summarize([
    { expected: true, predicted: true, operation: "crop" },
    { expected: true, predicted: false, operation: "crop" },
    { expected: false, predicted: true, operation: "unrelated" },
    { expected: false, predicted: false, operation: "unrelated" },
    { expected: false, predicted: false, operation: "unrelated" },
  ]);
  expect(metrics).toEqual({ tp: 1, fn: 1, fp: 1, tn: 2,
    recall: 0.5, precision: 0.5, falsePositiveRate: 1 / 3, f1: 0.5 });
  expect(breakdown[0]).toEqual({ operation: "crop", correct: 1, total: 2 });
});

it("distinguishes undefined precision from zero recall", () => {
  const negative = { expected: false, predicted: false, operation: "unrelated" };
  expect(() => summarize([negative])).toThrow();
  expect(summarize([negative, { expected: true, predicted: false, operation: "crop" }])
    .metrics).toMatchObject({ precision: null, recall: 0, f1: 0 });
});
