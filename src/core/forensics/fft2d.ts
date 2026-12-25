export interface Complex {
  re: number;
  im: number;
}

export interface Fft2DAnalysis {
  size: number;
  totalEnergy: number;
  lowFreqRatio: number;
  midFreqRatio: number;
  highFreqRatio: number;
  peakToMeanRatio: number;
  moireSuspected: boolean;
  aiSpectralAnomalyScore: number; // 0..100 (higher = more suspicious)
  interpretation: string;
}

function nextPowerOfTwo(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/**
 * 1D Cooley-Tukey radix-2 FFT (in-place on power-of-two array).
 */
export function fft1d(input: Complex[]): Complex[] {
  const n = input.length;
  if (n <= 1) return input.map((c) => ({ ...c }));
  if ((n & (n - 1)) !== 0) {
    throw new Error("FFT length must be a power of 2.");
  }

  const out: Complex[] = input.map((c) => ({ ...c }));

  // Bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
  }

  // Iterative butterflies
  for (let len = 2; len <= n; len <<= 1) {
    const angle = (-2 * Math.PI) / len;
    const wlenRe = Math.cos(angle);
    const wlenIm = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      for (let j = 0; j < len / 2; j++) {
        const u = out[i + j];
        const v = out[i + j + len / 2];
        const tRe = v.re * wRe - v.im * wIm;
        const tIm = v.re * wIm + v.im * wRe;
        out[i + j] = { re: u.re + tRe, im: u.im + tIm };
        out[i + j + len / 2] = { re: u.re - tRe, im: u.im - tIm };
        const nextWRe = wRe * wlenRe - wIm * wlenIm;
        const nextWIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nextWRe;
        wIm = nextWIm;
      }
    }
  }

  return out;
}

/**
 * Computes a 2D FFT on a square power-of-two grayscale matrix (0..255).
 * Automatically resizes/pads smaller matrices up to the nearest power of 2 (min 8, max 128).
 */
export function analyzeFft2D(matrix: number[][]): Fft2DAnalysis {
  if (!matrix.length || !matrix[0]?.length) {
    throw new Error("Input pixel matrix cannot be empty.");
  }

  const rawH = matrix.length;
  const rawW = matrix[0].length;
  const size = Math.min(128, Math.max(8, nextPowerOfTwo(Math.max(rawH, rawW))));

  // Compute mean for DC-centered padding
  let sum = 0;
  let count = 0;
  for (let y = 0; y < rawH; y++) {
    for (let x = 0; x < rawW; x++) {
      sum += matrix[y][x] ?? 0;
      count++;
    }
  }
  const mean = count > 0 ? sum / count : 0;

  // Build padded complex grid (zero-mean to avoid DC dominance)
  const grid: Complex[][] = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => ({
      re: y < rawH && x < rawW ? (matrix[y][x] ?? mean) - mean : 0,
      im: 0,
    }))
  );

  // FFT along rows
  for (let y = 0; y < size; y++) {
    grid[y] = fft1d(grid[y]);
  }

  // FFT along columns
  for (let x = 0; x < size; x++) {
    const col = Array.from({ length: size }, (_, y) => grid[y][x]);
    const transformed = fft1d(col);
    for (let y = 0; y < size; y++) {
      grid[y][x] = transformed[y];
    }
  }

  // Compute centered power spectrum & radial frequency bands
  const half = size / 2;
  const maxRadius = Math.sqrt(2) * half;
  let totalEnergy = 0;
  let lowEnergy = 0;
  let midEnergy = 0;
  let highEnergy = 0;
  let nonDcMaxMag = 0;
  let nonDcSumMag = 0;
  let nonDcCount = 0;

  for (let y = 0; y < size; y++) {
    const sy = (y + half) % size - half;
    for (let x = 0; x < size; x++) {
      const sx = (x + half) % size - half;
      const c = grid[y][x];
      const magSq = c.re * c.re + c.im * c.im;
      const r = Math.sqrt(sx * sx + sy * sy);
      const normR = r / maxRadius;

      if (r > 0) {
        totalEnergy += magSq;
        if (normR < 0.25) lowEnergy += magSq;
        else if (normR < 0.6) midEnergy += magSq;
        else highEnergy += magSq;

        const mag = Math.sqrt(magSq);
        // True screen Moiré and synthetic grid artifacts live in mid-to-high frequencies (normR >= 0.25),
        // avoiding false positives from low-frequency document borders or smooth illumination gradients.
        if (normR >= 0.25) {
          if (mag > nonDcMaxMag) nonDcMaxMag = mag;
          nonDcSumMag += mag;
          nonDcCount++;
        }
      }
    }
  }

  const safeTotal = totalEnergy > 1e-9 ? totalEnergy : 1;
  const lowFreqRatio = lowEnergy / safeTotal;
  const midFreqRatio = midEnergy / safeTotal;
  const highFreqRatio = highEnergy / safeTotal;
  const meanMag = nonDcCount > 0 ? nonDcSumMag / nonDcCount : 1;
  const peakToMeanRatio = meanMag > 1e-9 ? nonDcMaxMag / meanMag : 0;

  // Periodic screen recapture (Moiré) produces sharp isolated mid/high-frequency spectral peaks
  const moireSuspected =
    peakToMeanRatio > 14 && (midEnergy + highEnergy) / safeTotal > 0.12 && totalEnergy > 100;

  // Heuristic spectral anomaly score (periodic peaks or unnatural high-freq deficit/excess)
  let anomaly = 0;
  if (moireSuspected) anomaly += 45;
  if (peakToMeanRatio > 8) anomaly += Math.min(30, (peakToMeanRatio - 8) * 3);
  if (highFreqRatio > 0.45) anomaly += Math.min(35, (highFreqRatio - 0.45) * 100);
  if (highFreqRatio < 0.005 && totalEnergy > 100) anomaly += 25;

  const aiSpectralAnomalyScore = Math.round(Math.min(100, Math.max(0, anomaly)));

  let interpretation = "Spectre fréquentiel naturel et équilibré.";
  if (moireSuspected) {
    interpretation =
      "Pics périodiques détectés dans le spectre FFT 2D (suspicion d'effet moiré / écran filmé ou grille synthétique).";
  } else if (aiSpectralAnomalyScore >= 40) {
    interpretation =
      "Anomalie de distribution fréquentielle détectée (haute fréquence atypique).";
  }

  return {
    size,
    totalEnergy: Number(totalEnergy.toFixed(2)),
    lowFreqRatio: Number(lowFreqRatio.toFixed(4)),
    midFreqRatio: Number(midFreqRatio.toFixed(4)),
    highFreqRatio: Number(highFreqRatio.toFixed(4)),
    peakToMeanRatio: Number(peakToMeanRatio.toFixed(2)),
    moireSuspected,
    aiSpectralAnomalyScore,
    interpretation,
  };
}
