import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { compareContentLineage } from "@/core/continuity/lineage";
import photos from "./photos.json";

const revision = "a160f384523ac70173d069954b7084bee79fb68e";
const base = "https://raw.githubusercontent.com/scikit-image/scikit-image/" + revision + "/skimage/data/";
const dir = "data/raw/veritas/" + revision;

async function load(name: string, expected: string) {
  const path = dir + "/" + name;
  let bytes: Buffer;
  let cached = true;
  try {
    bytes = await readFile(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    cached = false;
    const response = await fetch(base + name, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(name + ": HTTP " + response.status);
    bytes = Buffer.from(await response.arrayBuffer());
  }
  if (createHash("sha256").update(bytes).digest("hex") !== expected)
    throw new Error("Invalid SHA-256: " + path);
  if (!cached) await writeFile(path, bytes);
  return bytes;
}

async function matrix(bytes: Buffer) {
  const pixels = await sharp(bytes).resize(32, 32, { fit: "fill" })
    .removeAlpha().greyscale().raw().toBuffer();
  if (pixels.length !== 1024) throw new Error("Expected a 32x32 luminance matrix");
  return Array.from({ length: 32 }, (_, y) =>
    Array.from(pixels.subarray(y * 32, (y + 1) * 32)));
}

type Photo = { name: string; pixels: number[][] };
function compare(a: Photo, b: Photo, operation: string) {
  const { linkType, continuityScore } = compareContentLineage(a.pixels, b.pixels);
  if (!Number.isFinite(continuityScore)) throw new Error("Invalid score");
  return { source: a.name, candidate: b.name, operation, expected: a.name === b.name,
    predicted: linkType !== "UNRELATED", linkType, continuityScore };
}

async function main() {
  await mkdir(dir, { recursive: true });
  const originals: Photo[] = [];
  const cases: ReturnType<typeof compare>[] = [];
  const entries = Object.entries(photos);
  if (entries.length < 2 || new Set(Object.values(photos)).size !== entries.length)
    throw new Error("Need distinct source files");
  for (const [name, hash] of entries) {
    const raw = await load(name, hash);
    const source = { name, pixels: await matrix(raw) };
    const { width, height } = await sharp(raw).metadata();
    const left = Math.floor(width / 10), top = Math.floor(height / 10);
    const variants = {
      jpeg35: sharp(raw).jpeg({ quality: 35 }),
      thumbnail: sharp(raw).resize(96, 96, { fit: "inside" }).png(),
      crop: sharp(raw).extract({ left, top, width: width - 2 * left, height: height - 2 * top }).png(),
    };
    for (const [operation, pipeline] of Object.entries(variants)) {
      const pixels = await matrix(await pipeline.toBuffer());
      cases.push(compare(source, { name, pixels }, operation));
    }
    for (const other of originals) cases.push(compare(other, source, "unrelated"));
    originals.push(source);
  }

  const positives = cases.filter(c => c.expected);
  const negatives = cases.filter(c => !c.expected);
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
  const report = { base, photos, versions: sharp.versions, metrics, breakdown, cases };
  await writeFile("real-media.json", JSON.stringify(report, null, 2) + "\n");
  console.table(breakdown);
  console.log(JSON.stringify(metrics));
}

main().catch(error => { console.error(error); process.exitCode = 1; });
