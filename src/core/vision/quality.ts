export interface FrameQualityMetrics {
  width: number;
  height: number;
  meanLuminance: number;
  rmsContrast: number;
  laplacianVariance: number;
  isBlurry: boolean;
  glareRatio: number; // ratio of clipped highlights >= 245
  glareSuspected: boolean;
  exposureStatus: "UNDEREXPOSED" | "BALANCED" | "OVEREXPOSED";
}

/**
 * Evaluates camera frame optical quality:
 * - Variance of 2D Laplacian for focus/sharpness (blur detection)
 * - Highlight clipping ratio for specular glare (glossy screen detection)
 * - Mean luminance & RMS contrast for exposure balance
 */
export function analyzeFrameQuality(matrix: number[][]): FrameQualityMetrics {
  const height = matrix.length;
  const width = matrix[0]?.length ?? 0;
  if (height < 4 || width < 4) {
    throw new Error("Frame matrix must be at least 4x4.");
  }

  let sum = 0;
  let glarePixels = 0;
  const total = height * width;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const v = matrix[y][x];
      sum += v;
      if (v >= 245) glarePixels++;
    }
  }

  const meanLuminance = sum / total;

  let varLum = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      varLum += (matrix[y][x] - meanLuminance) ** 2;
    }
  }
  const rmsContrast = Math.sqrt(varLum / total);

  // Variance of 2D Laplacian (classic Pech-Pacheco / OpenCV focus measure)
  const lapVals: number[] = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const lap =
        4 * matrix[y][x] -
        matrix[y - 1][x] -
        matrix[y + 1][x] -
        matrix[y][x - 1] -
        matrix[y][x + 1];
      lapVals.push(lap);
    }
  }
  const lapMean =
    lapVals.reduce((a, b) => a + b, 0) / Math.max(1, lapVals.length);
  const laplacianVariance =
    lapVals.reduce((a, b) => a + (b - lapMean) ** 2, 0) /
    Math.max(1, lapVals.length);

  const glareRatio = glarePixels / total;
  const isBlurry = laplacianVariance < 45;
  const glareSuspected = glareRatio > 0.12;

  let exposureStatus: FrameQualityMetrics["exposureStatus"] = "BALANCED";
  if (meanLuminance < 45) exposureStatus = "UNDEREXPOSED";
  else if (meanLuminance > 215) exposureStatus = "OVEREXPOSED";

  return {
    width,
    height,
    meanLuminance: Number(meanLuminance.toFixed(2)),
    rmsContrast: Number(rmsContrast.toFixed(2)),
    laplacianVariance: Number(laplacianVariance.toFixed(2)),
    isBlurry,
    glareRatio: Number(glareRatio.toFixed(4)),
    glareSuspected,
    exposureStatus,
  };
}
