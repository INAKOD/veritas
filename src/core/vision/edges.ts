export interface DocumentFramingAnalysis {
  edgeDensity: number; // ratio of strong Sobel edges
  meanGradient: number;
  boundingBox: {
    xMin: number;
    yMin: number;
    xMax: number;
    yMax: number;
    coverageRatio: number;
  };
  documentDetected: boolean;
  framingGuidance: string;
}

/**
 * Runs a 3x3 Sobel gradient operator to estimate document edges and bounding box
 * inside a camera frame.
 */
export function analyzeDocumentEdges(
  matrix: number[][],
  edgeThreshold = 55
): DocumentFramingAnalysis {
  const h = matrix.length;
  const w = matrix[0]?.length ?? 0;
  if (h < 4 || w < 4) {
    throw new Error("Frame matrix must be at least 4x4 for Sobel edge detection.");
  }

  let strongEdges = 0;
  let gradientSum = 0;
  let interiorCount = 0;

  let xMin = w;
  let yMin = h;
  let xMax = 0;
  let yMax = 0;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const gx =
        -matrix[y - 1][x - 1] +
        matrix[y - 1][x + 1] -
        2 * matrix[y][x - 1] +
        2 * matrix[y][x + 1] -
        matrix[y + 1][x - 1] +
        matrix[y + 1][x + 1];

      const gy =
        -matrix[y - 1][x - 1] -
        2 * matrix[y - 1][x] -
        matrix[y - 1][x + 1] +
        matrix[y + 1][x - 1] +
        2 * matrix[y + 1][x] +
        matrix[y + 1][x + 1];

      const mag = Math.sqrt(gx * gx + gy * gy);
      gradientSum += mag;
      interiorCount++;

      if (mag >= edgeThreshold) {
        strongEdges++;
        if (x < xMin) xMin = x;
        if (x > xMax) xMax = x;
        if (y < yMin) yMin = y;
        if (y > yMax) yMax = y;
      }
    }
  }

  const edgeDensity = strongEdges / Math.max(1, interiorCount);
  const meanGradient = gradientSum / Math.max(1, interiorCount);

  const hasBox = xMax > xMin && yMax > yMin;
  const boxArea = hasBox ? (xMax - xMin + 1) * (yMax - yMin + 1) : 0;
  const coverageRatio = boxArea / (h * w);

  const documentDetected = hasBox && coverageRatio >= 0.15 && edgeDensity >= 0.02;

  let framingGuidance = "Document bien cadré et prêt pour la certification.";
  if (!documentDetected) {
    framingGuidance =
      "Aucun document net détecté : rapprochez la caméra et assurez un contraste clair entre le papier et le fond.";
  } else if (coverageRatio < 0.3) {
    framingGuidance =
      "Document détecté mais un peu loin : rapprochez la caméra pour maximiser la précision forensique.";
  }

  return {
    edgeDensity: Number(edgeDensity.toFixed(4)),
    meanGradient: Number(meanGradient.toFixed(2)),
    boundingBox: {
      xMin: hasBox ? xMin : 0,
      yMin: hasBox ? yMin : 0,
      xMax: hasBox ? xMax : 0,
      yMax: hasBox ? yMax : 0,
      coverageRatio: Number(coverageRatio.toFixed(4)),
    },
    documentDetected,
    framingGuidance,
  };
}
