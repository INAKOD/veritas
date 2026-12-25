export interface MetadataForensicsResult {
  detectedFormat: "PDF" | "PNG" | "JPEG" | "WEBP" | "UNKNOWN";
  declaredFormat?: string;
  magicBytesValid: boolean;
  sizeBytes: number;
  softwareSignatures: string[];
  aiGeneratorSignatures: string[];
  c2paMarkerPresent: boolean;
  pdfDetails?: {
    version: string | null;
    eofMarkerCount: number;
    incrementalEditsDetected: boolean;
    producer: string | null;
    creator: string | null;
    creationDate: string | null;
    modDate: string | null;
    dateMismatch: boolean;
  };
  metadataAnomalyScore: number; // 0..100 (higher = more suspicious)
  verdict: "CLEAN_METADATA" | "EDITED_OR_AI_TRACES" | "SPOOFED_HEADER";
  findings: string[];
}

const EDITING_SOFTWARE_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: "Adobe Photoshop", regex: /adobe\s*photoshop|photoshop\s*\d/i },
  { name: "GIMP", regex: /\bgimp\b/i },
  { name: "Canva", regex: /\bcanva\b/i },
  { name: "Adobe Illustrator", regex: /adobe\s*illustrator/i },
  { name: "PDFtk / Ghostscript", regex: /pdftk|ghostscript/i },
  { name: "iLovePDF / Smallpdf", regex: /ilovepdf|smallpdf/i },
];

const AI_GENERATOR_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: "Stable Diffusion / Automatic1111", regex: /negative\s*prompt:|steps:\s*\d+,\s*sampler:|stable\s*diffusion/i },
  { name: "ComfyUI", regex: /\bcomfyui\b|\"class_type\"\s*:/i },
  { name: "Midjourney", regex: /\bmidjourney\b/i },
  { name: "DALL-E / OpenAI", regex: /\bdall-?e\b|trainedAlgorithmicMedia.*openai/i },
  { name: "Adobe Firefly", regex: /adobe\s*firefly/i },
  { name: "Google Imagen / Gemini", regex: /google\s*imagen|made\s*with\s*google\s*ai/i },
];

function detectFormatFromMagicBytes(buf: Buffer): MetadataForensicsResult["detectedFormat"] {
  if (buf.length >= 4 && buf.subarray(0, 4).toString("ascii") === "%PDF") {
    return "PDF";
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return "PNG";
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "JPEG";
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "WEBP";
  }
  return "UNKNOWN";
}

function normalizeFormat(raw?: string): string | undefined {
  if (!raw) return undefined;
  const s = raw.toLowerCase().trim();
  if (s.includes("pdf")) return "PDF";
  if (s.includes("png")) return "PNG";
  if (s.includes("jpg") || s.includes("jpeg")) return "JPEG";
  if (s.includes("webp")) return "WEBP";
  return s.toUpperCase();
}

function extractPdfField(latin1: string, field: string): string | null {
  const regex = new RegExp(`/${field}\\s*\\(([^)]{1,200})\\)`);
  const m = latin1.match(regex);
  return m ? m[1].trim() : null;
}

/**
 * Inspects binary file structure, magic bytes, embedded XMP/EXIF/PNG-tEXt/PDF metadata,
 * C2PA provenance markers, incremental PDF edits, and AI generator signatures.
 */
export function analyzeBinaryMetadata(
  buffer: Buffer,
  options?: { declaredFormat?: string }
): MetadataForensicsResult {
  if (!buffer || buffer.length < 4) {
    throw new Error("Binary buffer must contain at least 4 bytes.");
  }

  const detectedFormat = detectFormatFromMagicBytes(buffer);
  const declaredFormat = normalizeFormat(options?.declaredFormat);
  const magicBytesValid =
    detectedFormat !== "UNKNOWN" &&
    (!declaredFormat || declaredFormat === detectedFormat);

  // Inspect latin1 representation (capped to 2 MB for speed)
  const inspectText = buffer
    .subarray(0, Math.min(buffer.length, 2_000_000))
    .toString("latin1");

  const softwareSignatures: string[] = [];
  for (const p of EDITING_SOFTWARE_PATTERNS) {
    if (p.regex.test(inspectText)) softwareSignatures.push(p.name);
  }

  const aiGeneratorSignatures: string[] = [];
  for (const p of AI_GENERATOR_PATTERNS) {
    if (p.regex.test(inspectText)) aiGeneratorSignatures.push(p.name);
  }

  const c2paMarkerPresent =
    /\bc2pa\b|jumb|contentauth|c2pa\.actions/i.test(inspectText);

  let pdfDetails: MetadataForensicsResult["pdfDetails"];
  if (detectedFormat === "PDF") {
    const versionMatch = inspectText.match(/%PDF-(\d\.\d)/);
    const eofMatches = inspectText.match(/%%EOF/g) ?? [];
    const producer = extractPdfField(inspectText, "Producer");
    const creator = extractPdfField(inspectText, "Creator");
    const creationDate = extractPdfField(inspectText, "CreationDate");
    const modDate = extractPdfField(inspectText, "ModDate");
    const dateMismatch = Boolean(
      creationDate && modDate && creationDate !== modDate
    );

    pdfDetails = {
      version: versionMatch ? versionMatch[1] : null,
      eofMarkerCount: eofMatches.length,
      incrementalEditsDetected: eofMatches.length > 1,
      producer,
      creator,
      creationDate,
      modDate,
      dateMismatch,
    };
  }

  const findings: string[] = [];
  let anomaly = 0;

  if (!magicBytesValid) {
    anomaly += 65;
    findings.push(
      declaredFormat
        ? `Usurpation d'en-tête détectée : format déclaré "${declaredFormat}" mais magic bytes "${detectedFormat}".`
        : "Format binaire inconnu ou en-tête corrompu (magic bytes non reconnus)."
    );
  }

  if (aiGeneratorSignatures.length > 0) {
    anomaly += 55;
    findings.push(
      `Signature(s) de générateur IA détectée(s) dans les métadonnées : ${aiGeneratorSignatures.join(", ")}.`
    );
  }

  if (softwareSignatures.length > 0) {
    anomaly += 25;
    findings.push(
      `Trace(s) de logiciel d'édition détectée(s) : ${softwareSignatures.join(", ")}.`
    );
  }

  if (pdfDetails?.incrementalEditsDetected) {
    anomaly += 30;
    findings.push(
      `PDF modifié après création initiale : ${pdfDetails.eofMarkerCount} marqueurs %%EOF (sauvegardes incrémentales).`
    );
  }

  if (pdfDetails?.dateMismatch) {
    anomaly += 15;
    findings.push(
      `Écart temporel PDF : CreationDate (${pdfDetails.creationDate}) ≠ ModDate (${pdfDetails.modDate}).`
    );
  }

  if (c2paMarkerPresent) {
    anomaly = Math.max(0, anomaly - 15);
    findings.push(
      "Marqueur de provenance C2PA / Content Credentials (JUMBF) détecté dans le fichier."
    );
  }

  const metadataAnomalyScore = Math.round(Math.min(100, Math.max(0, anomaly)));

  let verdict: MetadataForensicsResult["verdict"] = "CLEAN_METADATA";
  if (!magicBytesValid) {
    verdict = "SPOOFED_HEADER";
  } else if (metadataAnomalyScore >= 25) {
    verdict = "EDITED_OR_AI_TRACES";
  }

  if (findings.length === 0) {
    findings.push(
      `En-tête ${detectedFormat} valide et aucune trace d'édition suspecte ni de générateur IA dans les métadonnées.`
    );
  }

  return {
    detectedFormat,
    declaredFormat,
    magicBytesValid,
    sizeBytes: buffer.byteLength,
    softwareSignatures,
    aiGeneratorSignatures,
    c2paMarkerPresent,
    pdfDetails,
    metadataAnomalyScore,
    verdict,
    findings,
  };
}
