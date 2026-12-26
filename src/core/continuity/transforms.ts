export interface TransformedVariant {
  id: string;
  label: string;
  category:
    | "exact"
    | "photometric"
    | "compression"
    | "geometric"
    | "tamper"
    | "recapture"
    | "chained";
  matrix: number[][];
}

function clamp255(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function resizeBilinear(
  src: number[][],
  targetH: number,
  targetW: number
): number[][] {
  const srcH = src.length;
  const srcW = src[0].length;
  return Array.from({ length: targetH }, (_, y) =>
    Array.from({ length: targetW }, (_, x) => {
      const sy = Math.min(srcH - 1, Math.floor((y * srcH) / targetH));
      const sx = Math.min(srcW - 1, Math.floor((x * srcW) / targetW));
      return src[sy][sx];
    })
  );
}

function cropAndRescale(src: number[][], marginRatio: number): number[][] {
  const h = src.length;
  const w = src[0].length;
  const dy = Math.max(1, Math.floor(h * marginRatio));
  const dx = Math.max(1, Math.floor(w * marginRatio));
  const cropped: number[][] = [];
  for (let y = dy; y < h - dy; y++) {
    cropped.push(src[y].slice(dx, w - dx));
  }
  return resizeBilinear(cropped, h, w);
}

function boxBlur3x3(src: number[][]): number[][] {
  const h = src.length;
  const w = src[0].length;
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => {
      let sum = 0;
      let n = 0;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const ny = y + oy;
          const nx = x + ox;
          if (ny >= 0 && ny < h && nx >= 0 && nx < w) {
            sum += src[ny][nx];
            n++;
          }
        }
      }
      return clamp255(sum / n);
    })
  );
}

function addDeterministicNoise(src: number[][], amplitude: number): number[][] {
  return src.map((row, y) =>
    row.map((v, x) => {
      const pseudo = (((x * 37 + y * 91 + x * y * 13) % 21) - 10) / 10;
      return clamp255(v + pseudo * amplitude);
    })
  );
}

function quantize(src: number[][], step: number): number[][] {
  return src.map((row) =>
    row.map((v) => clamp255(Math.round(v / step) * step))
  );
}

function shiftMatrix(src: number[][], dy: number, dx: number): number[][] {
  const h = src.length;
  const w = src[0].length;
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => {
      const sy = Math.max(0, Math.min(h - 1, y - dy));
      const sx = Math.max(0, Math.min(w - 1, x - dx));
      return src[sy][sx];
    })
  );
}

function localSplice(src: number[][], patchFraction = 0.2): number[][] {
  const out = src.map((r) => [...r]);
  const h = out.length;
  const w = out[0].length;
  const ph = Math.max(3, Math.floor(h * patchFraction));
  const pw = Math.max(3, Math.floor(w * patchFraction));
  for (let y = 2; y < 2 + ph && y < h; y++) {
    for (let x = 2; x < 2 + pw && x < w; x++) {
      out[y][x] = (x + y) % 2 === 0 ? 245 : 15;
    }
  }
  return out;
}

function addScreenMoire(src: number[][], strength = 22): number[][] {
  return src.map((row, y) =>
    row.map((v, x) =>
      clamp255(
        v +
          strength *
            Math.sin((2 * Math.PI * x) / 4) *
            Math.cos((2 * Math.PI * y) / 4)
      )
    )
  );
}

/**
 * Generates a rich structured synthetic reference image (32x32) with distinct
 * geometric & tonal landmarks (representing a real photograph or document).
 */
export function makeReferencePhotoMatrix(size = 32): number[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      const nx = x / size;
      const ny = y / size;
      // Sky-to-ground gradient + distinct bright sun + dark building silhouettes
      let val = 60 + ny * 110 + Math.sin(nx * Math.PI) * 35;
      const distSun = Math.hypot(nx - 0.72, ny - 0.25);
      if (distSun < 0.14) val = 235;
      if (nx > 0.15 && nx < 0.42 && ny > 0.45) val = 45;
      if (nx > 0.52 && nx < 0.78 && ny > 0.58) val = 75;
      return clamp255(val);
    })
  );
}

/**
 * Produces 20 controlled real-world transformations of a source image
 * to experimentally evaluate Digital Content Lineage Reconstruction.
 */
export function generate20TransformedVersions(
  original: number[][]
): TransformedVariant[] {
  const bright = original.map((r) => r.map((v) => clamp255(v + 20)));
  const dark = original.map((r) => r.map((v) => clamp255(v - 20)));
  const highContrast = original.map((r) =>
    r.map((v) => clamp255((v - 128) * 1.25 + 128))
  );
  const lowContrast = original.map((r) =>
    r.map((v) => clamp255((v - 128) * 0.75 + 128))
  );
  const gamma = original.map((r) =>
    r.map((v) => clamp255(Math.pow(v / 255, 0.8) * 255))
  );
  const quant16 = quantize(original, 16);
  const quant32 = quantize(original, 32);
  const downUp = resizeBilinear(
    resizeBilinear(original, Math.max(8, Math.floor(original.length / 2)), Math.max(8, Math.floor(original[0].length / 2))),
    original.length,
    original[0].length
  );
  const blur1 = boxBlur3x3(original);
  const blur2 = boxBlur3x3(blur1);
  const noiseMild = addDeterministicNoise(original, 8);
  const noiseMod = addDeterministicNoise(original, 18);
  const crop10 = cropAndRescale(original, 0.1);
  const crop18 = cropAndRescale(original, 0.18);
  const shifted = shiftMatrix(original, 1, 2);
  const spliced = localSplice(original, 0.2);
  const moireLight = addScreenMoire(original, 18);
  const chain1 = quantize(addDeterministicNoise(bright, 8), 16);
  const chain2 = boxBlur3x3(cropAndRescale(highContrast, 0.1));
  const chain3 = addScreenMoire(localSplice(quant16, 0.18), 16);

  return [
    { id: "T01", label: "Copie exacte (SHA-256 identique)", category: "exact", matrix: original.map((r) => [...r]) },
    { id: "T02", label: "Luminosité +20", category: "photometric", matrix: bright },
    { id: "T03", label: "Luminosité -20", category: "photometric", matrix: dark },
    { id: "T04", label: "Contraste +25%", category: "photometric", matrix: highContrast },
    { id: "T05", label: "Contraste -25%", category: "photometric", matrix: lowContrast },
    { id: "T06", label: "Correction Gamma (0.8)", category: "photometric", matrix: gamma },
    { id: "T07", label: "Quantification JPEG légère (step 16)", category: "compression", matrix: quant16 },
    { id: "T08", label: "Quantification JPEG forte (step 32)", category: "compression", matrix: quant32 },
    { id: "T09", label: "Redimensionnement 50% -> 100%", category: "compression", matrix: downUp },
    { id: "T10", label: "Flou 3x3 (1 passe)", category: "compression", matrix: blur1 },
    { id: "T11", label: "Flou 3x3 (2 passes)", category: "compression", matrix: blur2 },
    { id: "T12", label: "Bruit capteur léger (+/- 8)", category: "compression", matrix: noiseMild },
    { id: "T13", label: "Bruit modéré (+/- 18)", category: "compression", matrix: noiseMod },
    { id: "T14", label: "Recadrage bordure 10%", category: "geometric", matrix: crop10 },
    { id: "T15", label: "Recadrage bordure 18%", category: "geometric", matrix: crop18 },
    { id: "T16", label: "Décalage spatial (+1, +2 px)", category: "geometric", matrix: shifted },
    { id: "T17", label: "Retouche locale / Photoshop patch", category: "tamper", matrix: spliced },
    { id: "T18", label: "Capture d'écran (Moiré FFT)", category: "recapture", matrix: moireLight },
    { id: "T19", label: "Chaîne : Luminosité + Bruit + JPEG", category: "chained", matrix: chain1 },
    { id: "T20", label: "Chaîne : JPEG + Retouche + Moiré", category: "chained", matrix: chain3 },
  ];
}

/**
 * Generates 5 structurally unrelated distractor images to measure False Match Rate (FMR).
 */
export function generate5UnrelatedDistractors(size = 32): Array<{
  id: string;
  label: string;
  matrix: number[][];
}> {
  return [
    {
      id: "D01",
      label: "Distracteur 1 : Diagonale inversée",
      matrix: Array.from({ length: size }, (_, y) =>
        Array.from({ length: size }, (_, x) => clamp255(250 - ((x + y) / (2 * size)) * 230))
      ),
    },
    {
      id: "D02",
      label: "Distracteur 2 : Damier haute fréquence",
      matrix: Array.from({ length: size }, (_, y) =>
        Array.from({ length: size }, (_, x) => ((Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0 ? 240 : 15))
      ),
    },
    {
      id: "D03",
      label: "Distracteur 3 : Anneaux concentriques",
      matrix: Array.from({ length: size }, (_, y) =>
        Array.from({ length: size }, (_, x) => {
          const r = Math.hypot(x - size / 2, y - size / 2);
          return clamp255(128 + 110 * Math.cos(r * 0.9));
        })
      ),
    },
    {
      id: "D04",
      label: "Distracteur 4 : Bandes verticales alternées",
      matrix: Array.from({ length: size }, () =>
        Array.from({ length: size }, (_, x) => (Math.floor(x / 3) % 2 === 0 ? 225 : 30))
      ),
    },
    {
      id: "D05",
      label: "Distracteur 5 : Coin lumineux opposé",
      matrix: Array.from({ length: size }, (_, y) =>
        Array.from({ length: size }, (_, x) => {
          const d = Math.hypot(x - 4, y - 4) / size;
          return clamp255(245 * Math.max(0, 1 - d * 1.6));
        })
      ),
    },
  ];
}
