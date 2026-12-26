"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type {
  AiInvolvementLevel,
  VerificationResult,
  VeritasCertificate,
} from "@/core/crypto/signer";
import type {
  BenfordAnalysis,
  ElaResidualAnalysis,
  Fft2DAnalysis,
  MetadataForensicsResult,
  ProvenanceDiffResult,
  TextForensicsResult,
  VeritasTrustReport,
} from "@/core/forensics";
import type { LiveFrameAnalysisResult } from "@/core/vision";
import type {
  ClaimVerificationResult,
  MetaPrediction,
  TrainedMetaModel,
  VeritasBenchmarkReport,
} from "@/core/ml";
import type { NineQuestionInvestigationReport } from "@/core/attribution";
import type {
  Continuity20BenchmarkReport,
  LineageComparisonResult,
} from "@/core/continuity";
import type {
  DisputeProtocolReport,
  RealityConsistencyReport,
  UnknownPatternReport,
} from "@/core/evidence";
import type { TemporalIntegrityReport } from "@/core/capture";
import { TRANSLATIONS, type Lang } from "@/core/i18n/translations";

type TabId =
  | "overview"
  | "certify"
  | "text"
  | "pixels"
  | "camera"
  | "ml"
  | "project"
  | "metadata"
  | "master"
  | "attribution"
  | "continuity"
  | "evidence"
  | "capture";

type PoleId = "overview" | "certify" | "analyze" | "investigate" | "lab";

const POLE_CONFIG: Record<
  PoleId,
  {
    num: string;
    labels: Record<Lang, string>;
    desc: Record<Lang, string>;
    tools: TabId[];
  }
> = {
  overview: {
    num: "01",
    labels: { fr: "Vue d'ensemble", en: "Overview", tr: "Genel Bakış" },
    desc: {
      fr: "Cockpit de télémétrie en direct et accès rapide à chaque moteur Veritas.",
      en: "Live telemetry cockpit and quick launcher for every Veritas engine.",
      tr: "Canlı telemetri kokpiti ve her Veritas motoruna hızlı erişim.",
    },
    tools: ["overview"],
  },
  certify: {
    num: "02",
    labels: {
      fr: "Certifier & Capturer",
      en: "Certify & Capture",
      tr: "Sertifikala & Yakala",
    },
    desc: {
      fr: "Preuves cryptographiques Ed25519, arbres de Merkle multi-fichiers et capture chaînée.",
      en: "Ed25519 cryptographic proofs, multi-file Merkle trees, and hash-chained capture.",
      tr: "Ed25519 kriptografik kanıtlar, çok dosyalı Merkle ağaçları ve zincirli yakalama.",
    },
    tools: ["certify", "project", "capture"],
  },
  analyze: {
    num: "03",
    labels: {
      fr: "Analyser & Attribuer",
      en: "Analyze & Attribute",
      tr: "Analiz & Atıf",
    },
    desc: {
      fr: "Audit complet, AI DNA (9 questions), forensique texte/pixels/métadonnées et caméra OCR.",
      en: "Full audit, AI DNA (9 questions), text/pixel/metadata forensics, and live camera OCR.",
      tr: "Tam denetim, AI DNA (9 soru), metin/piksel/meta veri adli analizi ve canlı kamera OCR.",
    },
    tools: ["master", "attribution", "text", "pixels", "metadata", "camera"],
  },
  investigate: {
    num: "04",
    labels: {
      fr: "Enquêter & Contester",
      en: "Investigate & Dispute",
      tr: "Soruştur & İtiraz Et",
    },
    desc: {
      fr: "Reconstruction de filiation (20 transfos), contradictions Reality Gap, OOD et contre-expertise.",
      en: "Lineage reconstruction (20 transforms), Reality Gap contradictions, OOD & dispute protocol.",
      tr: "İçerik soyu yeniden kurma (20 dönüşüm), Reality Gap çelişkileri, OOD ve itiraz protokolü.",
    },
    tools: ["continuity", "evidence"],
  },
  lab: {
    num: "05",
    labels: {
      fr: "Laboratoire IA & API",
      en: "AI Lab & API",
      tr: "YZ Lab & API",
    },
    desc: {
      fr: "Modèle appris Closed-Loop (Hold-Out 100 %), ré-entraînement, benchmarks et documentation API.",
      en: "Closed-Loop learned model (100% Hold-Out), retraining, benchmarks, and OpenAPI docs.",
      tr: "Closed-Loop eğitilmiş model (%100 Hold-Out), yeniden eğitim, benchmark ve OpenAPI dokümanı.",
    },
    tools: ["ml"],
  },
};

const POLE_ORDER: PoleId[] = ["overview", "certify", "analyze", "investigate", "lab"];

interface EvidenceApiResponse {
  realityReport?: RealityConsistencyReport;
  unknownPatternReport?: UnknownPatternReport;
  disputeReport?: DisputeProtocolReport;
}

interface MasterAuditResponse {
  auditSummary: {
    title: string;
    auditedAt: string;
    enginesExecuted: string[];
    trustScore: number;
    trustVerdict: string;
    metaPrediction: MetaPrediction;
  };
  auditCertificate?: VeritasCertificate;
}

interface ProjectAuditResponse {
  projectName: string;
  merkleRoot: string;
  fileCount: number;
  averageAiLikelihoodScore: number;
  certificate: VeritasCertificate;
  qrSvg: string;
  fileAudits: Array<{
    path: string;
    sha256: string;
    bytes: number;
    aiLikelihoodScore: number;
    charEntropy: number;
    merkleProof: Array<{ position: "left" | "right"; hash: string }>;
  }>;
}

interface TextApiResponse {
  textForensics: TextForensicsResult;
  benford: BenfordAnalysis;
  trustReport: VeritasTrustReport;
}

interface ForensicsApiResponse {
  fft?: Fft2DAnalysis;
  ela?: ElaResidualAnalysis;
  dHash?: string;
  trustReport: VeritasTrustReport;
}

function MatrixThumbnail({
  matrix,
  alt,
}: {
  matrix?: number[][];
  alt: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !matrix || matrix.length === 0) return;
    const h = matrix.length;
    const w = matrix[0].length;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const imgData = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = Math.max(0, Math.min(255, Math.round(matrix[y][x])));
        const idx = (y * w + x) * 4;
        imgData.data[idx] = v;
        imgData.data[idx + 1] = v;
        imgData.data[idx + 2] = v;
        imgData.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }, [matrix]);

  if (!matrix || matrix.length === 0) return null;
  return (
    <canvas
      ref={canvasRef}
      aria-label={alt}
      style={{
        width: "100%",
        height: "92px",
        objectFit: "cover",
        borderRadius: "8px",
        border: "1px solid var(--border)",
        background: "#020504",
        display: "block",
      }}
    />
  );
}

function AudioWaveformCanvas({ samples }: { samples: number[] }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || samples.length === 0) return;
    const w = 420;
    const h = 72;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#030706";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(16, 185, 129, 0.25)";
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    const step = w / samples.length;
    ctx.strokeStyle = "#00e5cc";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    samples.forEach((s, i) => {
      const x = i * step;
      const y = h / 2 - Math.max(-1, Math.min(1, s)) * (h * 0.44);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }, [samples]);

  if (samples.length === 0) return null;
  return (
    <canvas
      ref={canvasRef}
      style={{
        width: "100%",
        height: "72px",
        borderRadius: "10px",
        border: "1px solid var(--border-strong)",
        display: "block",
      }}
    />
  );
}

function makePresetMatrix(kind: "natural" | "tampered" | "moire"): number[][] {
  const size = 32;
  const mat = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      if (kind === "moire") {
        return Math.round(
          128 +
            90 *
              Math.sin((2 * Math.PI * x) / 4) *
              Math.cos((2 * Math.PI * y) / 4)
        );
      }
      return Math.round(((x + y) / (2 * size)) * 210 + 20);
    })
  );
  if (kind === "tampered") {
    for (let y = 6; y < 14; y++) {
      for (let x = 16; x < 24; x++) {
        mat[y][x] = (x + y) % 2 === 0 ? 250 : 5;
      }
    }
  }
  return mat;
}

function makeCameraPreset(kind: "paper" | "blurry" | "screen"): number[][] {
  const size = 32;
  if (kind === "blurry") {
    return Array.from({ length: size }, (_, y) =>
      Array.from({ length: size }, (_, x) =>
        Math.round(125 + 6 * Math.sin((x + y) / 10))
      )
    );
  }
  if (kind === "screen") {
    return Array.from({ length: size }, (_, y) =>
      Array.from({ length: size }, (_, x) => {
        if (y < 6 && x < 24) return 252; // specular glare band
        return Math.round(
          135 +
            85 *
              Math.sin((2 * Math.PI * x) / 4) *
              Math.cos((2 * Math.PI * y) / 4)
        );
      })
    );
  }
  // Crisp physical paper document on dark desk with clean text lines
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      const inDoc = x >= 4 && x <= 27 && y >= 4 && y <= 27;
      if (!inDoc) return 35;
      const isTextLine = y % 4 === 0 && x >= 7 && x <= 24 && (x % 3 !== 0);
      return isTextLine ? 55 : 210;
    })
  );
}

export default function VeritasStudioPage() {
  const [lang, setLang] = useState<Lang>("fr");
  const t = TRANSLATIONS[lang];

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("veritas_lang") as Lang | null;
      if (saved === "fr" || saved === "en" || saved === "tr") {
        setLang(saved);
      }
    } catch {}
  }, []);

  function changeLang(next: Lang) {
    setLang(next);
    try {
      window.localStorage.setItem("veritas_lang", next);
      document.documentElement.lang = next;
    } catch {}
  }

  const [activePole, setActivePole] = useState<PoleId>("overview");
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [liveModelInfo, setLiveModelInfo] = useState<{
    version: string;
    sampleCount: number;
    finalLoss: number;
    accuracy: number;
  } | null>(null);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const poleParam = params.get("pole") as PoleId | null;
      const toolParam = params.get("tool") as TabId | null;
      if (poleParam && POLE_CONFIG[poleParam]) {
        setActivePole(poleParam);
        const poleTools = POLE_CONFIG[poleParam].tools;
        if (toolParam && poleTools.includes(toolParam)) {
          setActiveTab(toolParam);
        } else {
          setActiveTab(poleTools[0]);
        }
      } else if (toolParam) {
        const foundPole = POLE_ORDER.find((p) =>
          POLE_CONFIG[p].tools.includes(toolParam)
        );
        if (foundPole) {
          setActivePole(foundPole);
          setActiveTab(toolParam);
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    fetch("/api/v1/training/model")
      .then((r) => r.json())
      .then((data) => {
        if (data?.model) {
          setLiveModelInfo({
            version: data.model.version,
            sampleCount: data.model.sampleCount,
            finalLoss: data.model.finalLoss,
            accuracy: data.model.metrics?.accuracy ?? 1,
          });
        }
      })
      .catch(() => {});
  }, []);

  function selectPole(pole: PoleId, tool?: TabId) {
    setActivePole(pole);
    const poleTools = POLE_CONFIG[pole].tools;
    setActiveTab(tool && poleTools.includes(tool) ? tool : poleTools[0]);
  }

  // --- Tab 1: Certification ---
  const [title, setTitle] = useState("Rapport d'Audit Veritas");
  const [author, setAuthor] = useState("INAKOD");
  const [aiInvolvement, setAiInvolvement] =
    useState<AiInvolvementLevel>("assisted");
  const [aiModels, setAiModels] = useState("Veritas-v0.2, Qwen2.5");
  const [content, setContent] = useState(
    "Ce document est certifié cryptographiquement par Veritas (SHA-256 + Arbre de Merkle + Signature Ed25519). Toute modification d'un seul caractère sera immédiatement détectée."
  );
  const [signing, setSigning] = useState(false);
  const [certificate, setCertificate] = useState<VeritasCertificate | null>(
    null
  );
  const [qrSvg, setQrSvg] = useState<string>("");
  const [verifyContent, setVerifyContent] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] = useState<VerificationResult | null>(
    null
  );

  // --- Tab 2: Text & Benford Forensics ---
  const [sampleText, setSampleText] = useState(
    "Incroyable ! Hier soir, j'ai testé Veritas sur trois factures papier complètement froissées. Résultat ? Zéro erreur. Même quand un collègue a tenté de modifier un chiffre dans le total annuel (1240, 2310, 1490, 3120, 1890, 4210, 1150, 2780, 5400, 1980, 1340, 2190, 3650, 1080, 2450, 6120, 1760, 2890, 1520, 3910, 1410, 2670), le moteur a validé la distribution naturelle."
  );
  const [textLoading, setTextLoading] = useState(false);
  const [textResult, setTextResult] = useState<TextApiResponse | null>(null);

  // --- Tab 3: Pixel Forensics (FFT 2D + ELA Heatmap + dHash + OCR) ---
  const [pixelLoading, setPixelLoading] = useState(false);
  const [pixelLabel, setPixelLabel] = useState("Aucun échantillon analysé");
  const [pixelResult, setPixelResult] = useState<ForensicsApiResponse | null>(
    null
  );
  const [uploadedImageDataUrl, setUploadedImageDataUrl] = useState<string>("");
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrText, setOcrText] = useState("");

  // --- Tab 6: Multi-File Project Merkle Audit ---
  const [projectName, setProjectName] = useState("Veritas-Audit-Demo");
  const [projectLoading, setProjectLoading] = useState(false);
  const [projectResult, setProjectResult] =
    useState<ProjectAuditResponse | null>(null);

  // --- Tab 7: Binary Metadata Forensics & OpenAPI 3.1 ---
  const [metaLoading, setMetaLoading] = useState(false);
  const [metaLabel, setMetaLabel] = useState("Aucun fichier binaire analysé");
  const [metaResult, setMetaResult] = useState<MetadataForensicsResult | null>(
    null
  );

  // --- Tab 8: Master Full-Audit, Provenance Diff & HD Mind Map Gallery ---
  const [masterLoading, setMasterLoading] = useState(false);
  const [masterResult, setMasterResult] = useState<MasterAuditResponse | null>(
    null
  );
  const [diffOriginal, setDiffOriginal] = useState(
    "Contrat signé : montant total 12500 EUR, livraison prévue le 15 mars 2026."
  );
  const [diffModified, setDiffModified] = useState(
    "Contrat signé : montant total 92500 EUR, livraison prévue le 15 mars 2026."
  );
  const [diffLoading, setDiffLoading] = useState(false);
  const [diffResult, setDiffResult] = useState<ProvenanceDiffResult | null>(
    null
  );

  // --- Tab 9: Multimodal Attribution, Deepfake & 9 Forensic Questions ---
  const [attrLoading, setAttrLoading] = useState(false);
  const [attrLabel, setAttrLabel] = useState("Choisissez une modalité à investiguer");
  const [attrResult, setAttrResult] =
    useState<NineQuestionInvestigationReport | null>(null);

  // --- Tab 10: Veritas Continuity Engine (20-Transformation Lineage Lab) ---
  const [contLoading, setContLoading] = useState(false);
  const [contReport, setContReport] =
    useState<Continuity20BenchmarkReport | null>(null);

  // --- Tab 11: Evidence Intelligence (Reality Gap, Unknown OOD & Dispute) ---
  const [evLoading, setEvLoading] = useState(false);
  const [evResult, setEvResult] = useState<EvidenceApiResponse | null>(null);

  // --- Tab 12: Trusted Capture & Temporal Integrity Map ---
  const [capLoading, setCapLoading] = useState(false);
  const [capReport, setCapReport] = useState<TemporalIntegrityReport | null>(
    null
  );

  async function runCaptureScenario(kind: "intact" | "tampered") {
    setCapLoading(true);
    try {
      const baseSegments = [
        { index: 1, durationMs: 5000, timestampIso: "2026-12-26T01:40:00Z", content: "FRAME_STREAM_SEG_01_AUTH" },
        { index: 2, durationMs: 5000, timestampIso: "2026-12-26T01:40:05Z", content: "FRAME_STREAM_SEG_02_AUTH" },
        { index: 3, durationMs: 5000, timestampIso: "2026-12-26T01:40:10Z", content: "FRAME_STREAM_SEG_03_AUTH" },
        { index: 4, durationMs: 5000, timestampIso: "2026-12-26T01:40:15Z", content: "FRAME_STREAM_SEG_04_AUTH" },
      ];
      const sealRes = await fetch("/api/v1/capture/trusted", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "seal",
          deviceModel: "Veritas Field Cam",
          deviceOs: "Android 15",
          attestationLevel:
            kind === "intact" ? "HARDWARE_BACKED_KEY" : "SOFTWARE_ATTESTATION",
          segments: baseSegments,
        }),
      });
      const sealed = await sealRes.json();
      if (!sealRes.ok) return;

      const liveSegments =
        kind === "intact"
          ? baseSegments.map((s) => ({ index: s.index, content: s.content }))
          : [
              { index: 1, content: "FRAME_STREAM_SEG_01_AUTH" },
              { index: 2, content: "FRAME_STREAM_SEG_02_AUTH" },
              { index: 3, content: "FRAME_STREAM_SEG_03_DEEPFAKE_REPLACED" },
              // Segment 4 intentionally omitted (cut/missing)
            ];

      const verifyRes = await fetch("/api/v1/capture/trusted", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "verify",
          manifest: sealed.manifest,
          liveSegments,
        }),
      });
      const verified = await verifyRes.json();
      if (verifyRes.ok) setCapReport(verified.report);
    } finally {
      setCapLoading(false);
    }
  }

  async function runEvidenceScenario(kind: "consistent" | "conflict") {
    setEvLoading(true);
    try {
      const payload =
        kind === "consistent"
          ? {
              evidenceItems: [
                {
                  id: "PHOTO_01",
                  type: "photo",
                  timestampIso: "2026-12-25T14:00:00Z",
                  location: { lat: 0.4162, lon: 9.4673, label: "Libreville" },
                  lightingAzimuthDeg: 210,
                  weather: "sunny",
                  claimedDate: "2026-12-25",
                },
                {
                  id: "VIDEO_01",
                  type: "video",
                  timestampIso: "2026-12-25T14:08:00Z",
                  location: { lat: 0.417, lon: 9.468, label: "Libreville" },
                  lightingAzimuthDeg: 215,
                  weather: "sunny",
                  audioEvent: "crowd",
                  visualEvent: "crowd",
                },
              ],
              features: {
                cryptoValid: 1,
                fftAnomaly: 0.05,
                elaTamper: 0.06,
                textAiLikelihood: 0.14,
                benfordAnomaly: 0.07,
                spoofRisk: 0.02,
              },
            }
          : {
              evidenceItems: [
                {
                  id: "PHOTO_A",
                  type: "photo",
                  timestampIso: "2026-12-25T14:00:00Z",
                  location: { lat: 48.8566, lon: 2.3522, label: "Paris" },
                  lightingAzimuthDeg: 90,
                  weather: "sunny",
                  claimedDate: "2026-11-01",
                },
                {
                  id: "VIDEO_B",
                  type: "video",
                  timestampIso: "2026-12-25T14:10:00Z",
                  location: { lat: 0.4162, lon: 9.4673, label: "Libreville" },
                  lightingAzimuthDeg: 230,
                  weather: "rainy",
                  audioEvent: "siren",
                  visualEvent: "quiet_street",
                },
              ],
              features: {
                cryptoValid: 1,
                fftAnomaly: 0.95,
                elaTamper: 0.92,
                textAiLikelihood: 0.05,
                benfordAnomaly: 0.95,
                spoofRisk: 0.9,
              },
            };

      const res = await fetch("/api/v1/evidence/investigate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) setEvResult(data);
    } finally {
      setEvLoading(false);
    }
  }

  const [contSourcePreview, setContSourcePreview] = useState<string>("");
  const [contSourceName, setContSourceName] = useState<string>("");
  const [contSourceMatrix, setContSourceMatrix] = useState<number[][] | null>(null);
  const [contCandPreview, setContCandPreview] = useState<string>("");
  const [contCandName, setContCandName] = useState<string>("");
  const [contCandMatrix, setContCandMatrix] = useState<number[][] | null>(null);
  const [contCompareLoading, setContCompareLoading] = useState(false);
  const [contCompareResult, setContCompareResult] =
    useState<LineageComparisonResult | null>(null);

  function loadContinuityImage(
    e: React.ChangeEvent<HTMLInputElement>,
    slot: "source" | "candidate"
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = new Image();
      img.onload = () => {
        const size = 32;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        const matrix: number[][] = [];
        for (let y = 0; y < size; y++) {
          const row: number[] = [];
          for (let x = 0; x < size; x++) {
            const idx = (y * size + x) * 4;
            row.push(
              Math.round(
                0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
              )
            );
          }
          matrix.push(row);
        }
        if (slot === "source") {
          setContSourcePreview(dataUrl);
          setContSourceName(file.name);
          setContSourceMatrix(matrix);
        } else {
          setContCandPreview(dataUrl);
          setContCandName(file.name);
          setContCandMatrix(matrix);
        }
        setContCompareResult(null);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }

  async function handleCompareTwoImages() {
    if (!contSourceMatrix || !contCandMatrix) return;
    setContCompareLoading(true);
    try {
      const res = await fetch("/api/v1/continuity/benchmark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "compare",
          sourceMatrix: contSourceMatrix,
          candidateMatrix: contCandMatrix,
        }),
      });
      const data = await res.json();
      if (res.ok && data.comparison) {
        setContCompareResult(data.comparison);
      }
    } finally {
      setContCompareLoading(false);
    }
  }

  async function handleRunContinuity20(useUploadedSource = false) {
    setContLoading(true);
    try {
      const res =
        useUploadedSource && contSourceMatrix
          ? await fetch("/api/v1/continuity/benchmark", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                mode: "benchmark20",
                sourceMatrix: contSourceMatrix,
              }),
            })
          : await fetch("/api/v1/continuity/benchmark", { method: "GET" });
      const data = await res.json();
      if (res.ok) setContReport(data.report);
    } finally {
      setContLoading(false);
    }
  }

  // --- Real Manual Multimodal Inputs (AI DNA, Voice Recorder, Master Audit, Trusted Capture, Real ML Training) ---
  const [attrMode, setAttrMode] = useState<"text" | "image" | "audio" | "video" | "code">("text");
  const [attrInputText, setAttrInputText] = useState("");
  const [attrInputCode, setAttrInputCode] = useState("");
  const [attrFileStatus, setAttrFileStatus] = useState("");
  const [attrImagePreview, setAttrImagePreview] = useState("");
  const [attrAudioUrl, setAttrAudioUrl] = useState("");
  const [attrAudioSamples, setAttrAudioSamples] = useState<number[]>([]);
  const [attrVideoFrames, setAttrVideoFrames] = useState<number[][][]>([]);
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const [masterCustomTitle, setMasterCustomTitle] = useState("Mon Document Réel");
  const [masterCustomText, setMasterCustomText] = useState("");
  const [masterImageMatrix, setMasterImageMatrix] = useState<number[][] | null>(null);
  const [masterImageBase64, setMasterImageBase64] = useState<string>("");
  const [masterImageName, setMasterImageName] = useState<string>("");
  const [masterImagePreview, setMasterImagePreview] = useState<string>("");

  const [capFileName, setCapFileName] = useState<string>("");
  const [capFileChunks, setCapFileChunks] = useState<string[] | null>(null);

  const [mlCustomText, setMlCustomText] = useState("");
  const [mlCustomLabel, setMlCustomLabel] = useState<0 | 1>(0);
  const [mlCustomMatrix, setMlCustomMatrix] = useState<number[][] | null>(null);
  const [mlCustomImageName, setMlCustomImageName] = useState<string>("");
  const [mlInjectStatus, setMlInjectStatus] = useState<string>("");

  // --- Real Manual Reality Gap / Dispute Builder ---
  const [evCityA, setEvCityA] = useState<"paris" | "libreville" | "istanbul" | "newyork">("paris");
  const [evCityB, setEvCityB] = useState<"paris" | "libreville" | "istanbul" | "newyork">("paris");
  const [evTimeA, setEvTimeA] = useState("2026-12-25T14:00:00Z");
  const [evTimeB, setEvTimeB] = useState("2026-12-25T14:15:00Z");
  const [evWeatherA, setEvWeatherA] = useState<"sunny" | "rainy" | "cloudy">("sunny");
  const [evWeatherB, setEvWeatherB] = useState<"sunny" | "rainy" | "cloudy">("rainy");
  const [evLightA, setEvLightA] = useState(90);
  const [evLightB, setEvLightB] = useState(235);
  const [evAudioMismatch, setEvAudioMismatch] = useState(true);
  const [evImageMatrix, setEvImageMatrix] = useState<number[][] | null>(null);
  const [evImageName, setEvImageName] = useState("");
  const [evImagePreview, setEvImagePreview] = useState("");

  const CITY_COORDS: Record<
    "paris" | "libreville" | "istanbul" | "newyork",
    { lat: number; lon: number; label: string }
  > = {
    paris: { lat: 48.8566, lon: 2.3522, label: "Paris" },
    libreville: { lat: 0.4162, lon: 9.4673, label: "Libreville" },
    istanbul: { lat: 41.0082, lon: 28.9784, label: "Istanbul" },
    newyork: { lat: 40.7128, lon: -74.006, label: "New York" },
  };

  async function handleCertifyFileLoad(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buf);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    setTitle(file.name);
    setContent(`VERITAS_FILE_PROOF|name=${file.name}|bytes=${file.size}|type=${file.type || "binary"}|sha256=${hex}`);
  }

  async function handleCameraPhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const { matrix } = await extractMatrixAndBase64(file);
    if (matrix.length > 0) {
      await analyzeLiveMatrix(matrix, "webcam");
    }
  }

  async function handleEvImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setEvImagePreview(URL.createObjectURL(file));
    const { matrix } = await extractMatrixAndBase64(file);
    setEvImageMatrix(matrix);
    setEvImageName(file.name);
  }

  async function runCustomEvidenceInvestigation() {
    setEvLoading(true);
    try {
      let fftAnomaly = 0.12;
      let elaTamper = 0.1;
      let spoofRisk = 0.05;
      if (evImageMatrix) {
        const pRes = await fetch("/api/v1/analyze/forensics", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pixelMatrix: evImageMatrix, blockSize: 4 }),
        });
        const pData = await pRes.json();
        if (pRes.ok) {
          fftAnomaly = Number(((pData.fft?.aiSpectralAnomalyScore ?? 12) / 100).toFixed(4));
          elaTamper = Number(((pData.ela?.tamperScore ?? 10) / 100).toFixed(4));
          spoofRisk = pData.fft?.moireSuspected ? 0.85 : 0.08;
        }
      }

      const payload = {
        mode: "full",
        evidences: [
          {
            id: "PREUVE_A",
            type: "photo",
            timestampIso: evTimeA,
            location: CITY_COORDS[evCityA],
            lightingAzimuthDeg: evLightA,
            weather: evWeatherA,
          },
          {
            id: "PREUVE_B",
            type: "video",
            timestampIso: evTimeB,
            location: CITY_COORDS[evCityB],
            lightingAzimuthDeg: evLightB,
            weather: evWeatherB,
            audioEvent: evAudioMismatch ? "siren" : "crowd_applause",
            visualEvent: evAudioMismatch ? "quiet_street" : "crowd_applause",
          },
        ],
        features: {
          cryptoValid: 0.5,
          fftAnomaly,
          elaTamper,
          textAiLikelihood: 0.18,
          benfordAnomaly: 0.1,
          spoofRisk,
        },
      };

      const res = await fetch("/api/v1/evidence/investigate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) setEvResult(data);
    } finally {
      setEvLoading(false);
    }
  }

  async function extractMatrixAndBase64(file: File): Promise<{
    matrix: number[][];
    base64: string;
  }> {
    const arrayBuf = await file.arrayBuffer();
    const slice = new Uint8Array(arrayBuf.slice(0, 49152));
    let bin = "";
    for (let i = 0; i < slice.length; i++) bin += String.fromCharCode(slice[i]);
    const base64 = btoa(bin);

    const dataUrl = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.readAsDataURL(file);
    });

    const matrix = await new Promise<number[][]>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const size = 32;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve([]);
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        const m: number[][] = [];
        for (let y = 0; y < size; y++) {
          const row: number[] = [];
          for (let x = 0; x < size; x++) {
            const idx = (y * size + x) * 4;
            row.push(
              Math.round(
                0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
              )
            );
          }
          m.push(row);
        }
        resolve(m);
      };
      img.src = dataUrl;
    });

    return { matrix, base64 };
  }

  async function decodeAudioBlobToSamples(blob: Blob): Promise<number[]> {
    const buf = await blob.arrayBuffer();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    try {
      const decoded = await ctx.decodeAudioData(buf.slice(0));
      const channel = decoded.getChannelData(0);
      const targetLen = Math.min(512, Math.max(64, channel.length));
      const step = Math.max(1, Math.floor(channel.length / targetLen));
      const samples: number[] = [];
      for (let i = 0; i < channel.length && samples.length < targetLen; i += step) {
        samples.push(Number(channel[i].toFixed(5)));
      }
      return samples;
    } finally {
      await ctx.close().catch(() => {});
    }
  }

  async function handleAttrImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttrImagePreview(URL.createObjectURL(file));
    setAttrLoading(true);
    setAttrFileStatus(`Extraction pixels + métadonnées de ${file.name}...`);
    try {
      const { matrix, base64 } = await extractMatrixAndBase64(file);
      setAttrLabel(`Image réelle : ${file.name}`);
      const res = await fetch("/api/v1/analyze/attribution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modality: "image",
          pixelMatrix: matrix,
          fileBase64: base64,
          fileName: file.name,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setAttrResult(data);
        setAttrFileStatus(`✓ Image analysée : ${file.name}`);
      }
    } finally {
      setAttrLoading(false);
    }
  }

  async function handleAttrAudioUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttrAudioUrl(URL.createObjectURL(file));
    setAttrLoading(true);
    setVoiceError("");
    setAttrFileStatus(`Décodage spectral PCM de ${file.name}...`);
    try {
      const samples = await decodeAudioBlobToSamples(file);
      setAttrAudioSamples(samples);
      setAttrLabel(`Audio / Note vocale : ${file.name} (${samples.length} échantillons PCM)`);
      const res = await fetch("/api/v1/analyze/attribution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modality: "audio",
          audioSamples: samples,
          fileName: file.name,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setAttrResult(data);
        setAttrFileStatus(`✓ Audio analysé : ${file.name}`);
      }
    } catch {
      setVoiceError("Format audio non supporté par le navigateur. Essayez WAV, MP3, M4A ou OGG.");
    } finally {
      setAttrLoading(false);
    }
  }

  async function startVoiceRecording() {
    setVoiceError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        setAttrAudioUrl(URL.createObjectURL(blob));
        setAttrLoading(true);
        setAttrFileStatus("Analyse spectrale et prosodique de ta note vocale...");
        try {
          const samples = await decodeAudioBlobToSamples(blob);
          setAttrAudioSamples(samples);
          setAttrLabel(`Note vocale enregistrée au micro (${samples.length} échantillons PCM)`);
          const res = await fetch("/api/v1/analyze/attribution", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              modality: "audio",
              audioSamples: samples,
              fileName: "note_vocale_micro.webm",
            }),
          });
          const data = await res.json();
          if (res.ok) {
            setAttrResult(data);
            setAttrFileStatus("✓ Note vocale analysée avec succès !");
          }
        } catch {
          setVoiceError("Impossible de décoder l'enregistrement micro.");
        } finally {
          setAttrLoading(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setVoiceRecording(true);
      setAttrFileStatus("🎙️ Enregistrement en cours... Parle puis clique sur Arrêter.");
    } catch {
      setVoiceError("Accès au micro refusé — tu peux importer un fichier audio ci-dessus.");
    }
  }

  function stopVoiceRecording() {
    if (mediaRecorderRef.current && voiceRecording) {
      mediaRecorderRef.current.stop();
      setVoiceRecording(false);
    }
  }

  async function handleAttrVideoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttrLoading(true);
    setAttrFileStatus(`Extraction des frames temporelles de ${file.name}...`);
    try {
      const url = URL.createObjectURL(file);
      const frames = await new Promise<number[][][]>((resolve, reject) => {
        const video = document.createElement("video");
        video.muted = true;
        video.playsInline = true;
        video.src = url;
        video.onloadedmetadata = async () => {
          const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 2;
          const times = [0.1, 0.35, 0.65, 0.9].map((r) => Math.min(dur - 0.05, Math.max(0, dur * r)));
          const captured: number[][][] = [];
          const size = 24;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          if (!ctx) return reject(new Error("Canvas unavailable"));

          for (const tSec of times) {
            await new Promise<void>((resSeek) => {
              video.onseeked = () => resSeek();
              video.currentTime = tSec;
            });
            ctx.drawImage(video, 0, 0, size, size);
            const { data } = ctx.getImageData(0, 0, size, size);
            const mat: number[][] = [];
            for (let y = 0; y < size; y++) {
              const row: number[] = [];
              for (let x = 0; x < size; x++) {
                const idx = (y * size + x) * 4;
                row.push(
                  Math.round(
                    0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
                  )
                );
              }
              mat.push(row);
            }
            captured.push(mat);
          }
          URL.revokeObjectURL(url);
          resolve(captured);
        };
        video.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error("Video load error"));
        };
      });

      setAttrVideoFrames(frames);
      setAttrLabel(`Vidéo réelle : ${file.name} (${frames.length} frames analysées)`);
      const res = await fetch("/api/v1/analyze/attribution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modality: "video",
          videoFrames: frames,
          fileName: file.name,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setAttrResult(data);
        setAttrFileStatus(`✓ Vidéo analysée : ${file.name}`);
      }
    } catch {
      setAttrFileStatus("Impossible d'extraire les frames de cette vidéo.");
    } finally {
      setAttrLoading(false);
    }
  }

  async function handleAttrManualTextOrCode() {
    const isCode = attrMode === "code";
    const value = isCode ? attrInputCode.trim() : attrInputText.trim();
    if (!value) return;
    setAttrLoading(true);
    setAttrLabel(isCode ? "Code source manuel" : "Texte manuel");
    try {
      const res = await fetch("/api/v1/analyze/attribution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isCode ? { modality: "code", code: value } : { modality: "text", text: value }
        ),
      });
      const data = await res.json();
      if (res.ok) setAttrResult(data);
    } finally {
      setAttrLoading(false);
    }
  }

  async function handleMasterImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMasterImagePreview(URL.createObjectURL(file));
    const { matrix, base64 } = await extractMatrixAndBase64(file);
    setMasterImageMatrix(matrix);
    setMasterImageBase64(base64);
    setMasterImageName(file.name);
  }

  async function runCustomMasterAudit() {
    if (!masterCustomText.trim() && !masterImageMatrix) return;
    setMasterLoading(true);
    try {
      const payload: Record<string, unknown> = {
        title: masterCustomTitle.trim() || "Audit Manuel Veritas",
        author: "INAKOD",
        sealAuditReport: true,
      };
      if (masterCustomText.trim()) payload.text = masterCustomText.trim();
      if (masterImageMatrix) {
        payload.pixelMatrix = masterImageMatrix;
        payload.fileBase64 = masterImageBase64;
        payload.fileName = masterImageName;
      }
      const res = await fetch("/api/v1/analyze/full-audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) setMasterResult(data);
    } finally {
      setMasterLoading(false);
    }
  }

  async function handleCaptureFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = new Uint8Array(await file.arrayBuffer());
    const sliceLen = Math.max(16, Math.ceil(Math.min(buf.length, 65536) / 4));
    const chunks: string[] = [];
    for (let i = 0; i < 4; i++) {
      const start = i * sliceLen;
      const part = buf.slice(start, start + sliceLen);
      let hex = `${file.name}:seg${i + 1}:`;
      for (let j = 0; j < Math.min(part.length, 256); j++) {
        hex += part[j].toString(16).padStart(2, "0");
      }
      chunks.push(hex);
    }
    setCapFileName(file.name);
    setCapFileChunks(chunks);
  }

  async function runCaptureOnUploadedFile(tamperSegment3: boolean) {
    if (!capFileChunks) return;
    setCapLoading(true);
    try {
      const now = Date.now();
      const sealRes = await fetch("/api/v1/capture/trusted", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "seal",
          deviceModel: `Fichier réel (${capFileName})`,
          deviceOs: "Veritas Web Studio",
          attestationLevel: "SOFTWARE_ATTESTATION",
          segments: capFileChunks.map((content, idx) => ({
            index: idx + 1,
            durationMs: 2500,
            timestampIso: new Date(now + idx * 2500).toISOString(),
            content,
          })),
        }),
      });
      const sealData = await sealRes.json();
      if (!sealRes.ok) return;

      const liveSegments = capFileChunks.map((content, idx) => ({
        index: idx + 1,
        content: tamperSegment3 && idx === 2 ? `${content}_TAMPERED_BYTE` : content,
      }));
      const verifyRes = await fetch("/api/v1/capture/trusted", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "verify",
          manifest: sealData.manifest,
          liveSegments,
        }),
      });
      const verifyData = await verifyRes.json();
      if (verifyRes.ok) setCapReport(verifyData.report);
    } finally {
      setCapLoading(false);
    }
  }

  async function handleMlImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const { matrix } = await extractMatrixAndBase64(file);
    setMlCustomMatrix(matrix);
    setMlCustomImageName(file.name);
  }

  async function handleInjectRealSampleAndTrain() {
    if (!mlCustomText.trim() && !mlCustomMatrix) return;
    setTrainLoading(true);
    setMlInjectStatus("1/3 Extraction des vecteurs forensiques réels...");
    try {
      let textAiLikelihood = 0.2;
      let benfordAnomaly = 0.08;
      let fftAnomaly = 0.08;
      let elaTamper = 0.08;
      let spoofRisk = 0.05;

      if (mlCustomText.trim()) {
        const tRes = await fetch("/api/v1/analyze/text", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: mlCustomText.trim() }),
        });
        const tData = await tRes.json();
        if (tRes.ok) {
          textAiLikelihood = Number(((tData.textForensics?.aiLikelihoodScore ?? 20) / 100).toFixed(4));
          benfordAnomaly = Number(((tData.benford?.anomalyScore ?? 8) / 100).toFixed(4));
        }
      }

      if (mlCustomMatrix) {
        const pRes = await fetch("/api/v1/analyze/forensics", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pixelMatrix: mlCustomMatrix, blockSize: 4 }),
        });
        const pData = await pRes.json();
        if (pRes.ok) {
          fftAnomaly = Number(((pData.fft?.aiSpectralAnomalyScore ?? 8) / 100).toFixed(4));
          elaTamper = Number(((pData.ela?.tamperScore ?? 8) / 100).toFixed(4));
          spoofRisk = pData.fft?.moireSuspected ? 0.85 : 0.05;
        }
      }

      setMlInjectStatus("2/3 Injection dans le dataset Veritas (/api/v1/datasets)...");
      await fetch("/api/v1/datasets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          samples: [
            {
              id: `user_real_${Date.now()}`,
              label: mlCustomLabel,
              features: {
                cryptoValid: mlCustomLabel === 0 ? 1 : 0,
                fftAnomaly,
                elaTamper,
                textAiLikelihood,
                benfordAnomaly,
                spoofRisk,
              },
            },
          ],
        }),
      });

      setMlInjectStatus("3/3 Ré-entraînement L2 du Méta-Modèle...");
      const res = await fetch("/api/v1/training/train", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          epochs: trainEpochs,
          predictFeatures: {
            cryptoValid: mlCustomLabel === 0 ? 1 : 0,
            fftAnomaly,
            elaTamper,
            textAiLikelihood,
            benfordAnomaly,
            spoofRisk,
          },
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setTrainedModel(data.model);
        setSamplePred(data.prediction);
        setMlInjectStatus(
          `✓ Échantillon réel injecté (label=${mlCustomLabel === 0 ? "AUTHENTIQUE" : "FALSIFIÉ/IA"}) et modèle ré-entraîné sur ${data.model.sampleCount} échantillons !`
        );
      }
    } finally {
      setTrainLoading(false);
    }
  }

  async function runAttributionPreset(
    preset: "text_gpt" | "image_faceswap" | "video_sora" | "audio_clone" | "code_ai"
  ) {
    setAttrLoading(true);
    try {
      let body: Record<string, unknown>;
      if (preset === "text_gpt") {
        setAttrLabel("Texte — GPT / Claude / Gemini / LLaMA / Mistral");
        body = {
          modality: "text",
          text: "En conclusion, il est important de noter que le système analyse les données avec une grande précision. Par conséquent, le module vérifie les métadonnées avec une grande rigueur. En conclusion, il est important de noter que le moteur produit des résultats fiables.",
        };
      } else if (preset === "image_faceswap") {
        setAttrLabel("Image & Face-Swap — Midjourney / DALL-E / SD / Flux");
        const bytes = new Uint8Array([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
          ...Array.from("tEXtparameters: Steps: 30, Sampler: Euler, Negative prompt: blurry, ComfyUI", (c) => c.charCodeAt(0)),
        ]);
        body = {
          modality: "image",
          pixelMatrix: makePresetMatrix("tampered"),
          fileBase64: btoa(String.fromCharCode(...bytes)),
          fileName: "portrait_faceswap.png",
        };
      } else if (preset === "video_sora") {
        setAttrLabel("Vidéo — Sora / Runway / Kling (Cohérence Temporelle)");
        const f1 = makePresetMatrix("natural");
        const f2 = makePresetMatrix("moire");
        const f3 = makePresetMatrix("natural");
        body = { modality: "video", videoFrames: [f1, f2, f3] };
      } else if (preset === "audio_clone") {
        setAttrLabel("Audio — ElevenLabs / Whisper / Suno (Clone Vocal)");
        const samples = Array.from({ length: 128 }, (_, i) =>
          Math.sin((2 * Math.PI * 2 * i) / 128)
        );
        body = { modality: "audio", audioSamples: samples };
      } else {
        setAttrLabel("Code — Copilot / Claude / GPT");
        body = {
          modality: "code",
          code: "/**\n * @param x number\n * @returns number\n */\n// 1. Validate input\n// 2. Compute result\n// 3. Return value\nexport function calc(x: number) {\n  return x * 2;\n}",
        };
      }

      const res = await fetch("/api/v1/analyze/attribution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (res.ok) setAttrResult(data);
    } finally {
      setAttrLoading(false);
    }
  }

  async function runMasterScenario(kind: "authentic" | "attack") {
    setMasterLoading(true);
    try {
      const payload =
        kind === "authentic"
          ? {
              title: "Dossier Officiel Authentique",
              author,
              text: "Rapport annuel certifié ! Les comptes de 2026 ont été vérifiés manuellement sur pièces originales. Zéro falsification.",
              numbers: Array.from({ length: 30 }, (_, i) =>
                Math.round(Math.pow(1.12, i + 1) * 10)
              ),
              pixelMatrix: makePresetMatrix("natural"),
              claim: "Les comptes de 2026 ont été vérifiés sur pièces originales.",
              sources: [
                "Rapport annuel certifié : les comptes de 2026 ont été vérifiés manuellement sur pièces originales.",
              ],
              sealAuditReport: true,
            }
          : {
              title: "Attaque Multi-Vecteurs (Fraude + Moiré)",
              author,
              text: "Le système analyse les documents avec une grande précision. Le module vérifie les données avec une grande rigueur. Le moteur calcule les scores avec une grande fiabilité.",
              numbers: Array.from({ length: 35 }, (_, i) => 900 + i),
              pixelMatrix: makePresetMatrix("moire"),
              claim: "Le montant officiel validé est de 950000 euros.",
              sources: ["Le montant officiel validé est de 15000 euros."],
              sealAuditReport: true,
            };

      const res = await fetch("/api/v1/analyze/full-audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) setMasterResult(data);
    } finally {
      setMasterLoading(false);
    }
  }

  async function handleRunDiff() {
    setDiffLoading(true);
    try {
      const res = await fetch("/api/v1/analyze/diff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalText: diffOriginal,
          modifiedText: diffModified,
        }),
      });
      const data = await res.json();
      if (res.ok) setDiffResult(data);
    } finally {
      setDiffLoading(false);
    }
  }

  function openPrintableAuditReport(report: MasterAuditResponse) {
    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Rapport Officiel Veritas — ${report.auditSummary.title}</title>
      <style>body{font-family:Segoe UI,Arial,sans-serif;max-width:820px;margin:2rem auto;padding:2rem;color:#0f172a;line-height:1.6}
      h1{color:#0284c7;border-bottom:2px solid #0284c7;padding-bottom:.5rem}
      .box{background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:1rem;margin:1rem 0}
      code{font-family:Consolas,monospace;font-size:.85rem;word-break:break-all}</style></head>
      <body><h1>VERITAS — Rapport Officiel d'Audit & Provenance</h1>
      <div class="box"><strong>Dossier :</strong> ${report.auditSummary.title}<br/>
      <strong>Date UTC :</strong> ${report.auditSummary.auditedAt}<br/>
      <strong>Veritas Trust Score :</strong> ${report.auditSummary.trustScore} / 100 (${report.auditSummary.trustVerdict})<br/>
      <strong>Prédiction Méta-Modèle :</strong> ${report.auditSummary.metaPrediction.predictedClass} (Authenticité ${report.auditSummary.metaPrediction.authenticityScore}%)<br/>
      <strong>Moteurs exécutés :</strong> ${report.auditSummary.enginesExecuted.join(", ")}</div>
      ${report.auditCertificate ? `<div class="box"><strong>Certificat Ed25519 du Rapport :</strong><br/>ID : <code>${report.auditCertificate.payload.certificateId}</code><br/>Merkle Root : <code>${report.auditCertificate.payload.merkleRoot}</code><br/>Signature : <code>${report.auditCertificate.signatureBase64}</code></div>` : ""}
      <p style="font-size:.85rem;color:#64748b">Généré par Veritas v4.0 (INAKOD) — Imprimez en PDF via Ctrl+P.</p></body></html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener");
  }

  async function runMetadataAudit(
    fileBase64: string,
    fileName: string,
    declaredFormat?: string
  ) {
    setMetaLoading(true);
    setMetaLabel(fileName);
    try {
      const res = await fetch("/api/v1/analyze/metadata", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileBase64, fileName, declaredFormat }),
      });
      const data = await res.json();
      if (res.ok) setMetaResult(data);
    } finally {
      setMetaLoading(false);
    }
  }

  function handleBinaryFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const b64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
      void runMetadataAudit(b64, file.name);
    };
    reader.readAsDataURL(file);
  }

  function runMetadataPreset(kind: "pdf_edited" | "png_ai" | "png_c2pa") {
    if (kind === "pdf_edited") {
      const raw =
        "%PDF-1.7\n1 0 obj << /Producer (Adobe Photoshop PDF) /CreationDate (D:20260101) /ModDate (D:20261225) >> endobj\n%%EOF\n% incremental edit\n%%EOF";
      void runMetadataAudit(btoa(raw), "contrat_modifie.pdf", "PDF");
    } else if (kind === "png_ai") {
      const bytes = new Uint8Array([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
        ...Array.from(
          "tEXtparameters: Steps: 30, Sampler: Euler a, Negative prompt: blurry, ComfyUI",
          (c) => c.charCodeAt(0)
        ),
      ]);
      const b64 = btoa(String.fromCharCode(...bytes));
      void runMetadataAudit(b64, "visuel_genere_ia.png", "PNG");
    } else {
      const bytes = new Uint8Array([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
        ...Array.from("jumb c2pa.actions contentauth authentic", (c) =>
          c.charCodeAt(0)
        ),
      ]);
      const b64 = btoa(String.fromCharCode(...bytes));
      void runMetadataAudit(b64, "photo_officielle_c2pa.png", "PNG");
    }
  }

  function downloadCertificateJson(cert: VeritasCertificate, filename: string) {
    const blob = new Blob([JSON.stringify(cert, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}.veritas.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function runBrowserOcr() {
    if (!uploadedImageDataUrl) return;
    setOcrLoading(true);
    setOcrText("");
    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("fra+eng");
      const { data } = await worker.recognize(uploadedImageDataUrl);
      await worker.terminate();
      setOcrText(data.text.trim() || "(Aucun texte lisible détecté)");
    } catch {
      setOcrText("Erreur OCR navigateur — réessayez avec une image plus nette.");
    } finally {
      setOcrLoading(false);
    }
  }

  async function runProjectAudit(
    files: Array<{ path: string; content: string }>,
    name = projectName
  ) {
    setProjectLoading(true);
    try {
      const res = await fetch("/api/v1/certify/project", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName: name,
          author,
          aiInvolvement: "assisted",
          aiModelsUsed: ["Veritas-v2.0"],
          files,
        }),
      });
      const data = await res.json();
      if (res.ok) setProjectResult(data);
    } finally {
      setProjectLoading(false);
    }
  }

  async function handleMultiFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files: Array<{ path: string; content: string }> = [];
    for (const f of Array.from(fileList).slice(0, 30)) {
      const text = await f.text();
      files.push({ path: f.name, content: text.slice(0, 150_000) });
    }
    void runProjectAudit(files, projectName);
  }

  // --- Tab 4: Live Camera & Anti-Spoofing ---
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveResult, setLiveResult] = useState<LiveFrameAnalysisResult | null>(
    null
  );

  // --- Tab 5: ML Meta-Model Training, Fact-Check & Adversarial Benchmark ---
  const [trainEpochs, setTrainEpochs] = useState(300);
  const [trainLoading, setTrainLoading] = useState(false);
  const [trainedModel, setTrainedModel] = useState<TrainedMetaModel | null>(null);
  const [samplePred, setSamplePred] = useState<MetaPrediction | null>(null);

  const [claimText, setClaimText] = useState(
    "Le contrat officiel porte sur un montant de 95000 euros."
  );
  const [claimSource, setClaimSource] = useState(
    "Le contrat officiel porte sur un montant de 15000 euros validé par Veritas."
  );
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimResult, setClaimResult] = useState<ClaimVerificationResult | null>(
    null
  );

  const [benchLoading, setBenchLoading] = useState(false);
  const [benchReport, setBenchReport] = useState<VeritasBenchmarkReport | null>(
    null
  );

  async function handleTrainModel() {
    setTrainLoading(true);
    try {
      const res = await fetch("/api/v1/training/train", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          epochs: trainEpochs,
          predictFeatures: {
            cryptoValid: 1,
            fftAnomaly: 0.05,
            elaTamper: 0.06,
            textAiLikelihood: 0.14,
            benfordAnomaly: 0.07,
            spoofRisk: 0.02,
          },
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setTrainedModel(data.model);
        setSamplePred(data.prediction);
      }
    } finally {
      setTrainLoading(false);
    }
  }

  async function handleVerifyClaim() {
    setClaimLoading(true);
    try {
      const res = await fetch("/api/v1/analyze/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          claim: claimText,
          sources: [claimSource],
        }),
      });
      const data = await res.json();
      if (res.ok) setClaimResult(data);
    } finally {
      setClaimLoading(false);
    }
  }

  async function handleRunBenchmark() {
    setBenchLoading(true);
    try {
      const res = await fetch("/api/v1/benchmark/run", { method: "POST" });
      const data = await res.json();
      if (res.ok) setBenchReport(data.report);
    } finally {
      setBenchLoading(false);
    }
  }

  async function startCamera() {
    setCameraError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError(
        "Caméra indisponible ou permission refusée — utilisez les presets de simulation ci-dessous."
      );
    }
  }

  function stopCamera() {
    const stream = videoRef.current?.srcObject as MediaStream | null;
    stream?.getTracks().forEach((t) => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
  }

  async function analyzeLiveMatrix(
    matrix: number[][],
    source: "webcam" | "simulation"
  ) {
    setLiveLoading(true);
    try {
      const res = await fetch("/api/v1/analyze/live-frame", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pixelMatrix: matrix, source }),
      });
      const data = await res.json();
      if (res.ok) setLiveResult(data);
    } finally {
      setLiveLoading(false);
    }
  }

  function captureWebcamFrame() {
    const video = videoRef.current;
    if (!video || !cameraActive) return;
    const size = 64;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);
    const matrix: number[][] = [];
    for (let y = 0; y < size; y++) {
      const row: number[] = [];
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        row.push(
          Math.round(
            0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
          )
        );
      }
      matrix.push(row);
    }
    void analyzeLiveMatrix(matrix, "webcam");
  }

  async function handleSign() {
    setSigning(true);
    setVerification(null);
    try {
      const res = await fetch("/api/v1/certify/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          author,
          aiInvolvement,
          aiModelsUsed: aiModels
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          content,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setCertificate(data.certificate);
        setQrSvg(data.qrSvg);
        setVerifyContent(content);
      }
    } finally {
      setSigning(false);
    }
  }

  async function handleVerify(customContent?: string) {
    if (!certificate) return;
    setVerifying(true);
    try {
      const targetContent = customContent ?? verifyContent;
      const res = await fetch("/api/v1/certify/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ certificate, content: targetContent }),
      });
      const data = await res.json();
      if (res.ok) setVerification(data);
    } finally {
      setVerifying(false);
    }
  }

  function simulateTamper() {
    const tampered = `${verifyContent} [MODIFIÉ]`;
    setVerifyContent(tampered);
    void handleVerify(tampered);
  }

  async function handleAnalyzeText(customText?: string) {
    setTextLoading(true);
    try {
      const target = customText ?? sampleText;
      const res = await fetch("/api/v1/analyze/text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: target }),
      });
      const data = await res.json();
      if (res.ok) setTextResult(data);
    } finally {
      setTextLoading(false);
    }
  }

  async function runPixelForensics(matrix: number[][], label: string) {
    setPixelLoading(true);
    setPixelLabel(label);
    try {
      const res = await fetch("/api/v1/analyze/forensics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pixelMatrix: matrix, blockSize: 4 }),
      });
      const data = await res.json();
      if (res.ok) setPixelResult(data);
    } finally {
      setPixelLoading(false);
    }
  }

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setUploadedImageDataUrl(dataUrl);
      setOcrText("");
      const img = new Image();
      img.onload = () => {
        const size = 64;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        const matrix: number[][] = [];
        for (let y = 0; y < size; y++) {
          const row: number[] = [];
          for (let x = 0; x < size; x++) {
            const idx = (y * size + x) * 4;
            const gray = Math.round(
              0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
            );
            row.push(gray);
          }
          matrix.push(row);
        }
        void runPixelForensics(matrix, `Image uploadée : ${file.name} (64×64)`);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  const currentPole = POLE_CONFIG[activePole];

  return (
    <div className="studio-shell">
      <aside className="studio-sidebar">
        <div>
          <Link href="/" className="brand-lockup" style={{ padding: "0.25rem 0.5rem" }}>
            <img
              src="/brand/veritas-logo.jpg"
              alt="Veritas Logo"
              className="brand-mark"
            />
            <div>
              <div style={{ lineHeight: 1.1 }}>VERITAS</div>
              <div style={{ fontSize: "0.62rem", letterSpacing: "0.14em", color: "var(--accent-2)" }}>
                EVIDENCE STUDIO
              </div>
            </div>
          </Link>

          <div className="studio-rail-group">
            <div className="studio-rail-label">
              {lang === "fr" ? "5 PÔLES ORDONNÉS" : lang === "tr" ? "5 DÜZENLİ BÖLÜM" : "5 ORDERED POLES"}
            </div>
            {POLE_ORDER.map((poleId) => {
              const cfg = POLE_CONFIG[poleId];
              return (
                <button
                  key={poleId}
                  className={`studio-nav-btn ${activePole === poleId ? "active" : ""}`}
                  onClick={() => selectPole(poleId)}
                >
                  <span>
                    <span style={{ opacity: 0.55, marginRight: "0.45rem", fontSize: "0.75rem" }}>
                      {cfg.num}
                    </span>
                    {cfg.labels[lang]}
                  </span>
                  {cfg.tools.length > 1 && (
                    <span className="studio-nav-count">{cfg.tools.length}</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="studio-rail-group" style={{ marginTop: "1.5rem" }}>
            <div className="studio-rail-label">
              {lang === "fr" ? "PORTAILS" : lang === "tr" ? "PORTALLAR" : "PORTALS"}
            </div>
            <Link href="/" className="studio-nav-btn" style={{ textDecoration: "none" }}>
              <span>← {lang === "fr" ? "Vitrine Accueil" : lang === "tr" ? "Ana Vitrin" : "Showcase Home"}</span>
            </Link>
            <Link href="/api-docs" className="studio-nav-btn" style={{ textDecoration: "none" }}>
              <span>API Explorer</span>
              <span className="studio-nav-count">20</span>
            </Link>
            <Link href="/dossier" className="studio-nav-btn" style={{ textDecoration: "none" }}>
              <span>Dossier PDF</span>
              <span className="studio-nav-count">3L</span>
            </Link>
          </div>
        </div>

        <div
          style={{
            padding: "0.85rem",
            borderRadius: "12px",
            background: "rgba(16, 185, 129, 0.08)",
            border: "1px solid var(--border)",
            fontSize: "0.75rem",
            color: "var(--muted)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", color: "var(--accent-2)", fontWeight: 700 }}>
            <span className="dot" /> API Live · 1 530 Tests
          </div>
          <div style={{ marginTop: "0.3rem" }}>
            {liveModelInfo
              ? `${liveModelInfo.version} · Loss ${liveModelInfo.finalLoss.toFixed(3)}`
              : "veritas-meta-v12-closed-loop"}
          </div>
        </div>
      </aside>

      <main className="studio-main">
        <header className="studio-topbar">
          <div>
            <div className="pillar-num">
              PÔLE {currentPole.num} · VERITAS EVIDENCE STUDIO
            </div>
            <h1 className="title" style={{ fontSize: "clamp(1.45rem, 2.5vw, 2rem)", marginTop: "0.15rem" }}>
              {currentPole.labels[lang]}
            </h1>
            <p className="subtitle" style={{ marginTop: "0.2rem" }}>
              {currentPole.desc[lang]}
            </p>
          </div>

          <div className="lang-group">
            {(["fr", "en", "tr"] as Lang[]).map((code) => (
              <button
                key={code}
                className={`lang-btn ${lang === code ? "active" : ""}`}
                onClick={() => changeLang(code)}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </header>

        {currentPole.tools.length > 1 && (
          <nav className="subtabs">
            {currentPole.tools.map((toolId) => {
              if (toolId === "overview") return null;
              return (
                <button
                  key={toolId}
                  className={`subtab ${activeTab === toolId ? "active" : ""}`}
                  onClick={() => setActiveTab(toolId)}
                >
                  {t.tabs[toolId]}
                </button>
              );
            })}
          </nav>
        )}

        {activeTab === "overview" && (
          <div style={{ display: "grid", gap: "1.35rem" }}>
            <div className="bento-grid">
              <div className="bento-card">
                <div className="pillar-num">CRYPTO &amp; TRUST</div>
                <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--accent-2)", marginTop: "0.25rem" }}>
                  Ed25519
                </div>
                <p style={{ fontSize: "0.84rem", color: "var(--muted)", marginTop: "0.3rem" }}>
                  SHA-256 · Merkle multi-fichiers · Trusted Capture par segments
                </p>
                <div className="actions">
                  <button className="btn btn-primary" style={{ padding: "0.5rem 0.9rem", fontSize: "0.82rem" }} onClick={() => selectPole("certify", "certify")}>
                    Certifier un fichier →
                  </button>
                </div>
              </div>

              <div className="bento-card">
                <div className="pillar-num">CONTINUITY ROBUSTNESS</div>
                <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--accent-2)", marginTop: "0.25rem" }}>
                  20 / 20
                </div>
                <p style={{ fontSize: "0.84rem", color: "var(--muted)", marginTop: "0.3rem" }}>
                  Transformations retrouvées · 0 faux rapprochement · Index 100/100
                </p>
                <div className="actions">
                  <button className="btn btn-secondary" style={{ padding: "0.5rem 0.9rem", fontSize: "0.82rem" }} onClick={() => selectPole("investigate", "continuity")}>
                    Tester la filiation →
                  </button>
                </div>
              </div>

              <div className="bento-card">
                <div className="pillar-num">CLOSED-LOOP ML MODEL</div>
                <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--accent-2)", marginTop: "0.25rem" }}>
                  {liveModelInfo ? `${Math.round(liveModelInfo.accuracy * 100)} %` : "100 %"}
                </div>
                <p style={{ fontSize: "0.84rem", color: "var(--muted)", marginTop: "0.3rem" }}>
                  {liveModelInfo
                    ? `${liveModelInfo.sampleCount} vecteurs réels · Hold-Out F1 100 % · Loss ${liveModelInfo.finalLoss.toFixed(4)}`
                    : "400 Train / 100 Unseen Hold-Out · F1 100 %"}
                </p>
                <div className="actions">
                  <button className="btn btn-secondary" style={{ padding: "0.5rem 0.9rem", fontSize: "0.82rem" }} onClick={() => selectPole("lab", "ml")}>
                    Ouvrir le Labo IA →
                  </button>
                </div>
              </div>
            </div>

            <section className="panel">
              <h2>
                {lang === "fr"
                  ? "Que veux-tu tester maintenant ?"
                  : lang === "tr"
                    ? "Şimdi neyi test etmek istersin?"
                    : "What would you like to test right now?"}
              </h2>
              <p className="panel-desc">
                {lang === "fr"
                  ? "Choisis directement une mission ci-dessous — chaque outil s'ouvre seul, sans encombrement."
                  : lang === "tr"
                    ? "Aşağıdan doğrudan bir görev seç — her araç karmaşa olmadan tek başına açılır."
                    : "Pick a mission directly below — every tool opens cleanly on its own."}
              </p>

              <div className="bento-grid">
                <button className="bento-card" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => selectPole("analyze", "master")}>
                  <div className="pillar-num">AUDIT GLOBAL</div>
                  <strong style={{ display: "block", marginTop: "0.25rem", color: "var(--text)" }}>
                    Audit Forensique Complet
                  </strong>
                  <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
                    Exécute tous les moteurs en un clic et génère un certificat d&apos;audit.
                  </span>
                </button>

                <button className="bento-card" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => selectPole("analyze", "attribution")}>
                  <div className="pillar-num">AI DNA · 9 QUESTIONS</div>
                  <strong style={{ display: "block", marginTop: "0.25rem", color: "var(--text)" }}>
                    Attribution Multimodale &amp; Indéterminé
                  </strong>
                  <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
                    Texte, Image, Vidéo, Audio, Code — sépare P(IA) et P(Famille | IA).
                  </span>
                </button>

                <button className="bento-card" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => selectPole("investigate", "evidence")}>
                  <div className="pillar-num">REALITY GAP &amp; DISPUTE</div>
                  <strong style={{ display: "block", marginTop: "0.25rem", color: "var(--text)" }}>
                    Contradictions &amp; Contre-Expertise
                  </strong>
                  <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
                    Confronte plusieurs preuves, détecte l&apos;inconnu (OOD) et conteste un verdict.
                  </span>
                </button>

                <button className="bento-card" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => selectPole("certify", "capture")}>
                  <div className="pillar-num">TRUSTED CAPTURE</div>
                  <strong style={{ display: "block", marginTop: "0.25rem", color: "var(--text)" }}>
                    Carte d&apos;Intégrité Temporelle
                  </strong>
                  <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
                    Vérifie chaque segment indépendamment (Valide, Modifié, Manquant).
                  </span>
                </button>
              </div>
            </section>
          </div>
        )}

      {activeTab === "certify" && (
        <div className="grid-2">
          <section className="panel">
            <h2>Certifier un Document / Contenu</h2>
            <p className="panel-desc">
              Générez un passeport cryptographique infalsifiable prouvant
              l’intégrité et le niveau d’intervention de l’IA.
            </p>
            <div className="field">
              <label htmlFor="certify-real-file">
                Importer un vrai fichier à sceller (PDF, Image, Audio, Vidéo, Doc — optionnel)
              </label>
              <input
                id="certify-real-file"
                type="file"
                className="input"
                onChange={handleCertifyFileLoad}
              />
            </div>
            <div className="field">
              <label htmlFor="title">Titre du document / projet</label>
              <input
                id="title"
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="author">Auteur / Organisation</label>
              <input
                id="author"
                className="input"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="ai">Niveau d’intervention IA</label>
              <select
                id="ai"
                className="select"
                value={aiInvolvement}
                onChange={(e) =>
                  setAiInvolvement(e.target.value as AiInvolvementLevel)
                }
              >
                <option value="none">0 % IA — 100 % Humain</option>
                <option value="assisted">Assisté par IA</option>
                <option value="modified">Modifié par IA</option>
                <option value="generated">Généré par IA</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="models">Modèles IA utilisés</label>
              <input
                id="models"
                className="input"
                value={aiModels}
                onChange={(e) => setAiModels(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="content">Contenu à sceller</label>
              <textarea
                id="content"
                className="textarea"
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>
            <div className="actions">
              <button
                className="btn btn-primary"
                onClick={handleSign}
                disabled={signing}
              >
                {signing ? "Signature..." : "Sceller & Générer Certificat"}
              </button>
            </div>
          </section>

          <section className="panel">
            <h2>Certificat Veritas & Vérification Live</h2>
            <p className="panel-desc">
              Testez la vérification cryptographique ou simulez une
              falsification d’un seul caractère.
            </p>
            {!certificate ? (
              <div className="code-box">
                Cliquez sur « Sceller & Générer Certificat » à gauche pour créer
                votre certificat Ed25519 + QR Code.
              </div>
            ) : (
              <>
                <div className="code-box">
                  <div>
                    <strong>ID :</strong> {certificate.payload.certificateId}
                  </div>
                  <div>
                    <strong>SHA-256 :</strong>{" "}
                    {certificate.payload.contentSha256}
                  </div>
                  <div>
                    <strong>Merkle Root :</strong>{" "}
                    {certificate.payload.merkleRoot}
                  </div>
                  <div>
                    <strong>Intervention IA :</strong>{" "}
                    {certificate.payload.aiInvolvement}
                  </div>
                </div>
                {qrSvg && (
                  <div className="qr-wrap">
                    <div
                      className="qr-svg"
                      dangerouslySetInnerHTML={{ __html: qrSvg }}
                    />
                    <div style={{ fontSize: "0.84rem", color: "#94a3b8" }}>
                      <strong style={{ color: "#f1f5f9", display: "block" }}>
                        QR Code de Provenance Veritas
                      </strong>
                      Embarque l’ID, SHA-256, racine de Merkle, statut IA et
                      horodatage.
                    </div>
                  </div>
                )}
                <div className="field" style={{ marginTop: "1rem" }}>
                  <label htmlFor="verify-content">
                    Contenu à vérifier face au certificat
                  </label>
                  <textarea
                    id="verify-content"
                    className="textarea"
                    value={verifyContent}
                    onChange={(e) => setVerifyContent(e.target.value)}
                  />
                </div>
                <div className="actions">
                  <button
                    className="btn btn-secondary"
                    onClick={() => handleVerify()}
                    disabled={verifying}
                  >
                    {verifying ? "Vérification..." : "Vérifier l'authenticité"}
                  </button>
                  <button className="btn btn-danger" onClick={simulateTamper}>
                    Simuler une falsification
                  </button>
                  <button
                    className="btn btn-secondary"
                    onClick={() =>
                      downloadCertificateJson(
                        certificate,
                        certificate.payload.certificateId
                      )
                    }
                  >
                    Exporter .veritas.json
                  </button>
                </div>
                {verification && (
                  <div
                    className={`verdict ${verification.valid ? "ok" : "fail"}`}
                  >
                    <strong>
                      Verdict : {verification.verdict} —{" "}
                      {verification.valid ? "VALIDE" : "ALERTE FALSIFICATION"}
                    </strong>
                    <p style={{ fontSize: "0.88rem", marginTop: "0.3rem" }}>
                      {verification.summary}
                    </p>
                    <ul className="check-list">
                      {verification.checks.map((c) => (
                        <li key={c.name}>
                          {c.passed ? "✅" : "❌"} <code>{c.name}</code> —{" "}
                          {c.detail}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}

      {activeTab === "text" && (
        <div className="grid-2">
          <section className="panel">
            <h2>Laboratoire Forensique Texte & Chiffres</h2>
            <p className="panel-desc">
              Calcule l’entropie de Shannon, la burstiness, la richesse lexicale
              et audite automatiquement les chiffres selon la Loi de Benford.
            </p>
            <div className="actions" style={{ marginBottom: "1rem" }}>
              <button
                className="btn btn-secondary"
                onClick={() => {
                  const t =
                    "Le système analyse les documents numériques avec une grande précision technique. Le module vérifie les métadonnées internes avec une grande rigueur analytique. Le moteur calcule les indicateurs statistiques avec une grande fiabilité globale. Le service génère les rapports complets avec une grande clarté visuelle. Montants : 890, 910, 880, 920, 950, 870, 930, 895, 915, 940, 860, 905, 885, 925, 945, 875, 935, 900, 912, 948, 865, 932.";
                  setSampleText(t);
                  void handleAnalyzeText(t);
                }}
              >
                Preset : Texte IA + Chiffres Falsifiés
              </button>
            </div>
            <div className="field">
              <label htmlFor="sample-text">Texte / Document à analyser</label>
              <textarea
                id="sample-text"
                className="textarea"
                style={{ minHeight: "180px" }}
                value={sampleText}
                onChange={(e) => setSampleText(e.target.value)}
              />
            </div>
            <button
              className="btn btn-primary"
              onClick={() => handleAnalyzeText()}
              disabled={textLoading}
            >
              {textLoading
                ? "Calcul mathématique..."
                : "Lancer l'analyse mathématique"}
            </button>
          </section>

          <section className="panel">
            <h2>Résultats Statistiques & Loi de Benford</h2>
            {!textResult ? (
              <div className="code-box">
                Cliquez sur « Lancer l’analyse mathématique » pour calculer
                l’Entropie, la Burstiness et la Loi de Benford.
              </div>
            ) : (
              <>
                <div
                  className={`verdict ${
                    textResult.trustReport.trustScore >= 60 ? "ok" : "fail"
                  }`}
                >
                  <strong>
                    Veritas Trust Score : {textResult.trustReport.trustScore} /
                    100 ({textResult.trustReport.verdict})
                  </strong>
                </div>
                <div className="metric-grid">
                  <div className="metric-card">
                    <div className="metric-label">Probabilité IA (Stat.)</div>
                    <div className="metric-val">
                      {textResult.textForensics.aiLikelihoodScore}%
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">Burstiness</div>
                    <div className="metric-val">
                      {textResult.textForensics.burstiness}
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">Entropie Shannon</div>
                    <div className="metric-val">
                      {textResult.textForensics.charEntropy} b
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">Benford MAD</div>
                    <div className="metric-val">
                      {textResult.benford.meanAbsoluteDeviation}
                    </div>
                  </div>
                </div>
                <div className="code-box" style={{ marginTop: "1rem" }}>
                  <div>
                    <strong>Benford ({textResult.benford.sampleSize} chiffres) :</strong>{" "}
                    {textResult.benford.conformity} —{" "}
                    {textResult.benford.interpretation}
                  </div>
                  <ul className="check-list">
                    {textResult.textForensics.signals.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {activeTab === "pixels" && (
        <div className="grid-2">
          <section className="panel">
            <h2>Laboratoire Pixels : FFT 2D, ELA & dHash</h2>
            <p className="panel-desc">
              Uploadez n’importe quelle image ou testez nos échantillons
              mathématiques (gradient naturel, retouche collée, écran moiré).
            </p>
            <div className="field">
              <label htmlFor="img-upload">
                Analyser une image locale (PNG/JPG/WebP) + OCR Tesseract
              </label>
              <input
                id="img-upload"
                type="file"
                accept="image/*"
                className="input"
                onChange={handleImageUpload}
              />
            </div>
            {uploadedImageDataUrl && (
              <div className="actions" style={{ marginBottom: "0.75rem" }}>
                <button
                  className="btn btn-primary"
                  onClick={runBrowserOcr}
                  disabled={ocrLoading}
                >
                  {ocrLoading
                    ? "OCR Tesseract en cours..."
                    : "Lire le texte du document (OCR)"}
                </button>
                {ocrText && (
                  <button
                    className="btn btn-secondary"
                    onClick={() => {
                      setSampleText(ocrText);
                      setActiveTab("text");
                      void handleAnalyzeText(ocrText);
                    }}
                  >
                    Analyser ce texte (Benford & IA)
                  </button>
                )}
              </div>
            )}
            {ocrText && (
              <div className="code-box" style={{ marginBottom: "0.75rem" }}>
                <strong>Texte extrait (OCR Tesseract) :</strong>
                <div style={{ marginTop: "0.35rem", whiteSpace: "pre-wrap" }}>
                  {ocrText}
                </div>
              </div>
            )}
            <div className="actions">
              <button
                className="btn btn-secondary"
                disabled={pixelLoading}
                onClick={() =>
                  runPixelForensics(
                    makePresetMatrix("natural"),
                    "Preset : Image Naturelle"
                  )
                }
              >
                Tester Image Naturelle
              </button>
              <button
                className="btn btn-danger"
                disabled={pixelLoading}
                onClick={() =>
                  runPixelForensics(
                    makePresetMatrix("tampered"),
                    "Preset : Zone Retouchée / Collée"
                  )
                }
              >
                Tester Zone Retouchée (ELA)
              </button>
              <button
                className="btn btn-secondary"
                disabled={pixelLoading}
                onClick={() =>
                  runPixelForensics(
                    makePresetMatrix("moire"),
                    "Preset : Écran Filmé (Moiré FFT)"
                  )
                }
              >
                Tester Écran Moiré (FFT 2D)
              </button>
            </div>
          </section>

          <section className="panel">
            <h2>Heatmap Forensique & Spectre FFT 2D</h2>
            <p className="panel-desc">{pixelLabel}</p>
            {!pixelResult ? (
              <div className="code-box">
                Choisissez un preset ou uploadez une image à gauche pour lancer
                la FFT 2D, l’ELA et le hachage perceptuel dHash.
              </div>
            ) : (
              <>
                <div
                  className={`verdict ${
                    pixelResult.trustReport.trustScore >= 60 ? "ok" : "fail"
                  }`}
                >
                  <strong>
                    Veritas Trust Score : {pixelResult.trustReport.trustScore} /
                    100 ({pixelResult.trustReport.verdict})
                  </strong>
                </div>
                <div className="metric-grid">
                  <div className="metric-card">
                    <div className="metric-label">Anomalie FFT 2D</div>
                    <div className="metric-val">
                      {pixelResult.fft?.aiSpectralAnomalyScore ?? 0}/100
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">Moiré / Écran</div>
                    <div className="metric-val">
                      {pixelResult.fft?.moireSuspected ? "ALERTE" : "OK"}
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">Score Retouche ELA</div>
                    <div className="metric-val">
                      {pixelResult.ela?.tamperScore ?? 0}/100
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">dHash (64-bit)</div>
                    <div className="metric-val" style={{ fontSize: "0.9rem" }}>
                      {pixelResult.dHash}
                    </div>
                  </div>
                </div>
                <div className="code-box" style={{ marginTop: "1rem" }}>
                  <div>
                    <strong>FFT 2D :</strong> {pixelResult.fft?.interpretation}
                  </div>
                  <div style={{ marginTop: "0.4rem" }}>
                    <strong>ELA :</strong> {pixelResult.ela?.interpretation}
                  </div>
                </div>
                {pixelResult.ela && (
                  <div>
                    <div
                      style={{
                        fontSize: "0.82rem",
                        color: "#94a3b8",
                        marginTop: "0.9rem",
                      }}
                    >
                      Carte de chaleur ELA (les blocs rouges signalent les
                      anomalies locales de bruit) :
                    </div>
                    <div
                      className="heatmap-grid"
                      style={{
                        gridTemplateColumns: `repeat(${pixelResult.ela.blockGridCols}, 1fr)`,
                      }}
                    >
                      {pixelResult.ela.heatmap.flat().map((val, idx) => {
                        const r = Math.round(20 + val * 235);
                        const g = Math.round(210 * (1 - val * 0.8));
                        const b = Math.round(140 * (1 - val));
                        return (
                          <div
                            key={idx}
                            className="heatmap-cell"
                            title={`Intensité résiduelle: ${val}`}
                            style={{ backgroundColor: `rgb(${r}, ${g}, ${b})` }}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
      {activeTab === "camera" && (
        <div className="grid-2">
          <section className="panel">
            <h2>Veritas Live Cam — Scan Document Physique</h2>
            <p className="panel-desc">
              Filmez un document en direct : Veritas vérifie la netteté
              (Laplacien), le cadrage (Sobel), les reflets spéculaires et
              l’effet Moiré (FFT 2D) pour distinguer un vrai papier d’un écran.
            </p>
            <video
              ref={videoRef}
              playsInline
              muted
              style={{
                width: "100%",
                maxHeight: "240px",
                background: "#040908",
                borderRadius: "12px",
                border: "1px solid var(--border)",
                objectFit: "cover",
              }}
            />
            {cameraError && (
              <p style={{ color: "#fbbf24", fontSize: "0.84rem", marginTop: "0.5rem" }}>
                {cameraError}
              </p>
            )}
            <div className="actions">
              {!cameraActive ? (
                <button className="btn btn-primary" onClick={startCamera}>
                  Activer la Caméra
                </button>
              ) : (
                <>
                  <button
                    className="btn btn-primary"
                    onClick={captureWebcamFrame}
                    disabled={liveLoading}
                  >
                    {liveLoading ? "Analyse..." : "Capturer & Analyser"}
                  </button>
                  <button className="btn btn-secondary" onClick={stopCamera}>
                    Couper la Caméra
                  </button>
                </>
              )}
            </div>
            <div className="field" style={{ marginTop: "0.9rem" }}>
              <label htmlFor="cam-photo-upload">
                Ou importer une vraie photo de document (test Anti-Spoof + Netteté + Moiré)
              </label>
              <input
                id="cam-photo-upload"
                type="file"
                accept="image/*"
                className="input"
                disabled={liveLoading}
                onChange={handleCameraPhotoUpload}
              />
            </div>
            <div className="actions" style={{ marginTop: "0.6rem" }}>
              <button
                className="btn btn-secondary"
                disabled={liveLoading}
                onClick={() =>
                  analyzeLiveMatrix(makeCameraPreset("paper"), "simulation")
                }
              >
                Simuler : Vrai Papier Net
              </button>
              <button
                className="btn btn-secondary"
                disabled={liveLoading}
                onClick={() =>
                  analyzeLiveMatrix(makeCameraPreset("blurry"), "simulation")
                }
              >
                Simuler : Capture Floue
              </button>
              <button
                className="btn btn-danger"
                disabled={liveLoading}
                onClick={() =>
                  analyzeLiveMatrix(makeCameraPreset("screen"), "simulation")
                }
              >
                Simuler : Écran Filmé (Spoof)
              </button>
            </div>
          </section>

          <section className="panel">
            <h2>Diagnostic Optique & Anti-Spoofing</h2>
            {!liveResult ? (
              <div className="code-box">
                Activez votre caméra ou cliquez sur un preset de simulation pour
                lancer le diagnostic anti-spoofing en temps réel.
              </div>
            ) : (
              <>
                <div
                  className={`verdict ${
                    liveResult.isRealPaperLikely ? "ok" : "fail"
                  }`}
                >
                  <strong>
                    Verdict : {liveResult.verdict} — Risque Spoof :{" "}
                    {liveResult.spoofRiskScore}%
                  </strong>
                </div>
                <div className="metric-grid">
                  <div className="metric-card">
                    <div className="metric-label">Netteté (Laplacien)</div>
                    <div className="metric-val">
                      {liveResult.quality.laplacianVariance}
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">Reflets Écran</div>
                    <div className="metric-val">
                      {(liveResult.quality.glareRatio * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">Cadrage Sobel</div>
                    <div className="metric-val">
                      {(liveResult.framing.boundingBox.coverageRatio * 100).toFixed(0)}%
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">Moiré FFT 2D</div>
                    <div className="metric-val">
                      {liveResult.fft.moireSuspected ? "DÉTECTÉ" : "NON"}
                    </div>
                  </div>
                </div>
                <div className="code-box" style={{ marginTop: "1rem" }}>
                  <strong>Recommandations Veritas :</strong>
                  <ul className="check-list">
                    {liveResult.recommendations.map((r, i) => (
                      <li key={i}>• {r}</li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </section>
        </div>
      )}
      {activeTab === "ml" && (
        <div className="grid-2">
          <section className="panel">
            <h2>Entraîner le Méta-Modèle Veritas (Données Réelles + MLOps)</h2>
            <p className="panel-desc">
              Injecte ton <strong>propre texte ou ta propre image</strong> avec son
              étiquette réelle (<code>AUTHENTIQUE</code> ou <code>FALSIFIÉ / IA</code>) :
              Veritas extrait les 6 vraies mesures forensiques, les ajoute au dataset et
              ré-entraîne le classifieur L2 en direct.
            </p>
            <div className="field">
              <label htmlFor="ml-custom-text">1. Texte réel à injecter (optionnel)</label>
              <textarea
                id="ml-custom-text"
                className="textarea"
                style={{ minHeight: "74px" }}
                placeholder="Colle un vrai texte humain ou généré par IA..."
                value={mlCustomText}
                onChange={(e) => setMlCustomText(e.target.value)}
              />
            </div>
            <div className="grid-2" style={{ gap: "0.75rem" }}>
              <div className="field" style={{ marginBottom: "0.5rem" }}>
                <label htmlFor="ml-custom-img">2. Image réelle (optionnel)</label>
                <input
                  id="ml-custom-img"
                  type="file"
                  accept="image/*"
                  className="input"
                  onChange={handleMlImageSelect}
                />
                {mlCustomImageName && (
                  <div style={{ fontSize: "0.75rem", color: "var(--accent-2)", marginTop: "0.25rem" }}>
                    ✓ {mlCustomImageName}
                  </div>
                )}
              </div>
              <div className="field" style={{ marginBottom: "0.5rem" }}>
                <label htmlFor="ml-custom-label">3. Vérité terrain (Label)</label>
                <select
                  id="ml-custom-label"
                  className="select"
                  value={mlCustomLabel}
                  onChange={(e) => setMlCustomLabel(Number(e.target.value) as 0 | 1)}
                >
                  <option value={0}>0 — Document / Média AUTHENTIQUE</option>
                  <option value={1}>1 — FALSIFIÉ ou GÉNÉRÉ PAR IA</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="epochs">Nombre d’époques ({trainEpochs})</label>
              <input
                id="epochs"
                type="range"
                min={50}
                max={800}
                step={50}
                value={trainEpochs}
                onChange={(e) => setTrainEpochs(Number(e.target.value))}
                style={{ width: "100%" }}
              />
            </div>
            <div className="actions">
              <button
                className="btn btn-primary"
                onClick={handleInjectRealSampleAndTrain}
                disabled={trainLoading || (!mlCustomText.trim() && !mlCustomMatrix)}
              >
                {trainLoading
                  ? "Extraction & Entraînement..."
                  : "Ajouter mon fichier réel & Ré-entraîner"}
              </button>
              <button
                className="btn btn-secondary"
                onClick={handleTrainModel}
                disabled={trainLoading}
              >
                Ré-entraîner sur le dataset actuel
              </button>
              <button
                className="btn btn-secondary"
                onClick={handleRunBenchmark}
                disabled={benchLoading}
              >
                {benchLoading
                  ? "Benchmark..."
                  : "Benchmark Adversarial (10 Attaques)"}
              </button>
            </div>
            {mlInjectStatus && (
              <div style={{ fontSize: "0.82rem", color: "var(--accent-2)", marginTop: "0.6rem" }}>
                {mlInjectStatus}
              </div>
            )}

            {trainedModel && (
              <>
                <div className="metric-grid">
                  <div className="metric-card">
                    <div className="metric-label">F1-Score</div>
                    <div className="metric-val">
                      {(trainedModel.metrics.f1Score * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">ROC-AUC</div>
                    <div className="metric-val">
                      {(trainedModel.metrics.rocAuc * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">Accuracy</div>
                    <div className="metric-val">
                      {(trainedModel.metrics.accuracy * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">Final Loss</div>
                    <div className="metric-val">{trainedModel.finalLoss}</div>
                  </div>
                </div>
                <div className="code-box" style={{ marginTop: "1rem" }}>
                  <div>
                    <strong>Modèle :</strong> {trainedModel.version} (
                    {trainedModel.sampleCount} échantillons)
                  </div>
                  <div>
                    <strong>Matrice de Confusion :</strong> TP=
                    {trainedModel.metrics.confusionMatrix.tp}, TN=
                    {trainedModel.metrics.confusionMatrix.tn}, FP=
                    {trainedModel.metrics.confusionMatrix.fp}, FN=
                    {trainedModel.metrics.confusionMatrix.fn}
                  </div>
                  {samplePred && (
                    <div>
                      <strong>Inférence Test :</strong>{" "}
                      {samplePred.predictedClass} (Score Authenticité :{" "}
                      {samplePred.authenticityScore}/100)
                    </div>
                  )}
                </div>
                <div className="bento-card" style={{ marginTop: "0.9rem" }}>
                  <div className="pillar-num" style={{ marginBottom: "0.55rem" }}>
                    POIDS APPRIS DU MÉTA-MODÈLE (VERT = CONFIANCE · ROUGE = RISQUE)
                  </div>
                  <div style={{ display: "grid", gap: "0.45rem" }}>
                    {trainedModel.featureNames.map((fname, idx) => {
                      const w = trainedModel.weights[idx] ?? 0;
                      const pct = Math.min(100, Math.round((Math.abs(w) / 4) * 100));
                      const isTrust = w < 0;
                      return (
                        <div key={fname} style={{ fontSize: "0.78rem" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.18rem" }}>
                            <code>{fname}</code>
                            <strong style={{ color: isTrust ? "var(--ok)" : "var(--danger)" }}>
                              {w >= 0 ? `+${w.toFixed(3)}` : w.toFixed(3)}
                            </strong>
                          </div>
                          <div style={{ height: "7px", background: "#030706", borderRadius: "999px", overflow: "hidden", border: "1px solid var(--border)" }}>
                            <div
                              style={{
                                width: `${pct}%`,
                                height: "100%",
                                background: isTrust
                                  ? "linear-gradient(90deg, #10b981, #00e5cc)"
                                  : "linear-gradient(90deg, #fbbf24, #f87171)",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {benchReport && (
              <div
                className={`verdict ${
                  benchReport.passRatePercent === 100 ? "ok" : "fail"
                }`}
              >
                <strong>
                  Benchmark Adversarial : {benchReport.passedCases} /{" "}
                  {benchReport.totalCases} ({benchReport.passRatePercent}%) en{" "}
                  {benchReport.durationMs} ms
                </strong>
                <ul className="check-list">
                  {benchReport.cases.map((c) => (
                    <li key={c.id}>
                      {c.passed ? "✅" : "❌"} <code>{c.id}</code> [{c.category}]{" "}
                      {c.name} — {c.detail}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="panel">
            <h2>Vérification Factuelle (Claim NLI)</h2>
            <p className="panel-desc">
              Comparez une affirmation extraite d’un document face à une source
              officielle pour repérer les contradictions numériques ou de
              polarité.
            </p>
            <div className="field">
              <label htmlFor="claim-text">Affirmation à vérifier</label>
              <textarea
                id="claim-text"
                className="textarea"
                style={{ minHeight: "90px" }}
                value={claimText}
                onChange={(e) => setClaimText(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="claim-source">Source officielle de référence</label>
              <textarea
                id="claim-source"
                className="textarea"
                style={{ minHeight: "90px" }}
                value={claimSource}
                onChange={(e) => setClaimSource(e.target.value)}
              />
            </div>
            <button
              className="btn btn-primary"
              onClick={handleVerifyClaim}
              disabled={claimLoading}
            >
              {claimLoading ? "Vérification..." : "Vérifier l'affirmation"}
            </button>

            {claimResult && (
              <div
                className={`verdict ${
                  claimResult.verdict === "SUPPORTED" ? "ok" : "fail"
                }`}
              >
                <strong>
                  Verdict : {claimResult.verdict} (Confiance :{" "}
                  {claimResult.confidence}%)
                </strong>
                <p style={{ fontSize: "0.88rem", marginTop: "0.3rem" }}>
                  {claimResult.explanation}
                </p>
              </div>
            )}
          </section>
        </div>
      )}
      {activeTab === "project" && (
        <div className="grid-2">
          <section className="panel">
            <h2>Audit & Scellement de Projet Multi-Fichiers</h2>
            <p className="panel-desc">
              Sélectionnez plusieurs fichiers (code, contrats, rapports) :
              Veritas calcule l’<strong>Arbre de Merkle</strong>, une{" "}
              <strong>preuve d’inclusion par fichier</strong>, un audit IA
              linguistique et un <strong>Certificat Ed25519 exportable</strong>.
            </p>
            <div className="field">
              <label htmlFor="proj-name">Nom du projet à sceller</label>
              <input
                id="proj-name"
                className="input"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="multi-files">
                Importer plusieurs fichiers (.ts, .js, .py, .md, .txt, .json)
              </label>
              <input
                id="multi-files"
                type="file"
                multiple
                className="input"
                onChange={handleMultiFileUpload}
              />
            </div>
            <div className="actions">
              <button
                className="btn btn-primary"
                disabled={projectLoading}
                onClick={() =>
                  runProjectAudit(
                    [
                      {
                        path: "src/engine.ts",
                        content:
                          "export function verifyIntegrity(hash: string) { return hash.length === 64; }",
                      },
                      {
                        path: "docs/contrat.txt",
                        content:
                          "Contrat officiel validé par INAKOD le 26/12/2026. Aucune clause modifiée.",
                      },
                      {
                        path: "data/budget.csv",
                        content: "poste,montant\nServeurs,1240\nAudit,2310\nTests,1490",
                      },
                      {
                        path: "README.md",
                        content: "# Projet Certifié par Veritas Merkle Engine",
                      },
                    ],
                    projectName
                  )
                }
              >
                {projectLoading
                  ? "Scellement Merkle..."
                  : "Tester sur un Projet Démo (4 fichiers)"}
              </button>
            </div>
          </section>

          <section className="panel">
            <h2>Manifeste Merkle & Preuves par Fichier</h2>
            {!projectResult ? (
              <div className="code-box">
                Importez des fichiers ou cliquez sur « Tester sur un Projet Démo
                » pour générer le certificat Merkle multi-fichiers.
              </div>
            ) : (
              <>
                <div className="verdict ok">
                  <strong>
                    Projet Scellé : {projectResult.projectName} (
                    {projectResult.fileCount} fichiers)
                  </strong>
                  <div style={{ fontSize: "0.82rem", marginTop: "0.3rem" }}>
                    Racine de Merkle : <code>{projectResult.merkleRoot}</code>
                  </div>
                  <div style={{ fontSize: "0.82rem" }}>
                    Score IA moyen estimé :{" "}
                    <strong>{projectResult.averageAiLikelihoodScore}%</strong>
                  </div>
                </div>
                <div className="code-box" style={{ marginTop: "0.9rem" }}>
                  <ul className="check-list">
                    {projectResult.fileAudits.map((fa) => (
                      <li key={fa.path}>
                        ✅ <strong>{fa.path}</strong> ({fa.bytes} o) — SHA-256{" "}
                        <code>{fa.sha256.slice(0, 12)}…</code> · Preuve Merkle (
                        {fa.merkleProof.length} étapes) · IA {fa.aiLikelihoodScore}%
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="actions">
                  <button
                    className="btn btn-secondary"
                    onClick={() =>
                      downloadCertificateJson(
                        projectResult.certificate,
                        projectResult.projectName
                      )
                    }
                  >
                    Télécharger le Certificat Projet (.veritas.json)
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
      {activeTab === "metadata" && (
        <div className="grid-2">
          <section className="panel">
            <h2>Audit Forensique des Métadonnées Binaires</h2>
            <p className="panel-desc">
              Inspecte les octets bruts (magic bytes, structure PDF{" "}
              <code>%%EOF</code>, chunks PNG, traces Photoshop/Canva, signatures
              ComfyUI/Stable Diffusion/Midjourney et marqueurs{" "}
              <strong>C2PA</strong>).
            </p>
            <div className="field">
              <label htmlFor="bin-upload">
                Analyser un fichier local (PDF, PNG, JPEG, WebP)
              </label>
              <input
                id="bin-upload"
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                className="input"
                onChange={handleBinaryFileUpload}
              />
            </div>
            <div className="actions">
              <button
                className="btn btn-danger"
                disabled={metaLoading}
                onClick={() => runMetadataPreset("pdf_edited")}
              >
                Preset : PDF Modifié (2× %%EOF)
              </button>
              <button
                className="btn btn-danger"
                disabled={metaLoading}
                onClick={() => runMetadataPreset("png_ai")}
              >
                Preset : PNG ComfyUI / SD
              </button>
              <button
                className="btn btn-secondary"
                disabled={metaLoading}
                onClick={() => runMetadataPreset("png_c2pa")}
              >
                Preset : Image C2PA Authentique
              </button>
            </div>
            <div className="code-box" style={{ marginTop: "1.25rem" }}>
              <strong>Documentation OpenAPI 3.1 (20 endpoints actifs) :</strong>
              <div style={{ marginTop: "0.4rem" }}>
                <a
                  href="/api/v1/openapi.json"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "#00e5cc" }}
                >
                  Ouvrir /api/v1/openapi.json &rarr;
                </a>
                {" · "}
                <a
                  href="/api/v1/health"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "#34d399" }}
                >
                  Statut /api/v1/health &rarr;
                </a>
              </div>
            </div>
          </section>

          <section className="panel">
            <h2>Rapport d’Inspection Binaire</h2>
            <p className="panel-desc">{metaLabel}</p>
            {!metaResult ? (
              <div className="code-box">
                Importez un fichier PDF/PNG/JPG ou cliquez sur un preset à
                gauche pour inspecter ses métadonnées cachées.
              </div>
            ) : (
              <>
                <div
                  className={`verdict ${
                    metaResult.verdict === "CLEAN_METADATA" ? "ok" : "fail"
                  }`}
                >
                  <strong>
                    Verdict : {metaResult.verdict} — Score Anomalie :{" "}
                    {metaResult.metadataAnomalyScore}/100
                  </strong>
                </div>
                <div className="metric-grid">
                  <div className="metric-card">
                    <div className="metric-label">Format Détecté</div>
                    <div className="metric-val">{metaResult.detectedFormat}</div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">Magic Bytes</div>
                    <div className="metric-val">
                      {metaResult.magicBytesValid ? "VALIDE" : "USURPÉ"}
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">C2PA / JUMBF</div>
                    <div className="metric-val">
                      {metaResult.c2paMarkerPresent ? "PRÉSENT" : "ABSENT"}
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">Signatures IA</div>
                    <div className="metric-val">
                      {metaResult.aiGeneratorSignatures.length}
                    </div>
                  </div>
                </div>
                <div className="code-box" style={{ marginTop: "1rem" }}>
                  <strong>Constats Forensiques :</strong>
                  <ul className="check-list">
                    {metaResult.findings.map((f, i) => (
                      <li key={i}>• {f}</li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </section>
        </div>
      )}
      {activeTab === "master" && (
        <div style={{ display: "grid", gap: "1.5rem" }}>
          <div className="grid-2">
            <section className="panel">
              <h2>Audit Forensique Complet (Ton Fichier ou Scénario)</h2>
              <p className="panel-desc">
                Colle ton texte et/ou importe une vraie image : Veritas exécute
                simultanément Texte, Benford, FFT 2D, ELA, dHash, Métadonnées +
                Méta-Modèle et scelle le rapport en Ed25519.
              </p>
              <div className="field">
                <label htmlFor="master-title">Titre du dossier</label>
                <input
                  id="master-title"
                  className="input"
                  value={masterCustomTitle}
                  onChange={(e) => setMasterCustomTitle(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="master-text">Texte / Contenu du document (optionnel)</label>
                <textarea
                  id="master-text"
                  className="textarea"
                  style={{ minHeight: "76px" }}
                  placeholder="Colle ton texte ou extrait de document à auditer..."
                  value={masterCustomText}
                  onChange={(e) => setMasterCustomText(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="master-img">Image réelle à auditer (optionnel)</label>
                <input
                  id="master-img"
                  type="file"
                  accept="image/*"
                  className="input"
                  onChange={handleMasterImageSelect}
                />
                {masterImageName && (
                  <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginTop: "0.45rem" }}>
                    {masterImagePreview && (
                      <img
                        src={masterImagePreview}
                        alt={masterImageName}
                        style={{
                          width: "64px",
                          height: "64px",
                          objectFit: "cover",
                          borderRadius: "8px",
                          border: "1px solid var(--border-strong)",
                        }}
                      />
                    )}
                    <div style={{ fontSize: "0.78rem", color: "var(--accent-2)" }}>
                      ✓ Image prête : {masterImageName}
                    </div>
                  </div>
                )}
              </div>
              <div className="actions">
                <button
                  className="btn btn-primary"
                  disabled={masterLoading || (!masterCustomText.trim() && !masterImageMatrix)}
                  onClick={runCustomMasterAudit}
                >
                  {masterLoading ? "Audit en cours..." : "Auditer mon fichier réel"}
                </button>
                <button
                  className="btn btn-secondary"
                  disabled={masterLoading}
                  onClick={() => runMasterScenario("authentic")}
                >
                  Démo : Dossier Authentique
                </button>
                <button
                  className="btn btn-danger"
                  disabled={masterLoading}
                  onClick={() => runMasterScenario("attack")}
                >
                  Démo : Attaque Multi-Vecteurs
                </button>
              </div>
              {masterResult && (
                <div
                  className={`verdict ${
                    masterResult.auditSummary.trustScore >= 60 ? "ok" : "fail"
                  }`}
                >
                  <strong>
                    {masterResult.auditSummary.title} — Score :{" "}
                    {masterResult.auditSummary.trustScore}/100 (
                    {masterResult.auditSummary.trustVerdict})
                  </strong>
                  <div style={{ fontSize: "0.84rem", marginTop: "0.35rem" }}>
                    Méta-Modèle :{" "}
                    <strong>
                      {masterResult.auditSummary.metaPrediction.predictedClass}
                    </strong>{" "}
                    (Authenticité{" "}
                    {masterResult.auditSummary.metaPrediction.authenticityScore}
                    %) · Moteurs :{" "}
                    {masterResult.auditSummary.enginesExecuted.join(", ")}
                  </div>
                  <div className="actions">
                    <button
                      className="btn btn-secondary"
                      onClick={() => openPrintableAuditReport(masterResult)}
                    >
                      Exporter Rapport Officiel (PDF / HTML)
                    </button>
                  </div>
                </div>
              )}
            </section>

            <section className="panel">
              <h2>Diff de Provenance & Détection de Réécriture IA</h2>
              <p className="panel-desc">
                Compare deux versions d’un document pour détecter toute
                altération de chiffres ou réécriture stylistique par IA.
              </p>
              <div className="field">
                <label htmlFor="diff-orig">Version Originale</label>
                <textarea
                  id="diff-orig"
                  className="textarea"
                  style={{ minHeight: "72px" }}
                  value={diffOriginal}
                  onChange={(e) => setDiffOriginal(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="diff-mod">Version Modifiée</label>
                <textarea
                  id="diff-mod"
                  className="textarea"
                  style={{ minHeight: "72px" }}
                  value={diffModified}
                  onChange={(e) => setDiffModified(e.target.value)}
                />
              </div>
              <button
                className="btn btn-primary"
                onClick={handleRunDiff}
                disabled={diffLoading}
              >
                {diffLoading ? "Comparaison..." : "Comparer les deux versions"}
              </button>
              {diffResult && (
                <div
                  className={`verdict ${
                    diffResult.identical ? "ok" : "fail"
                  }`}
                >
                  <strong>Verdict : {diffResult.verdict}</strong>
                  <p style={{ fontSize: "0.85rem", marginTop: "0.25rem" }}>
                    {diffResult.summary}
                  </p>
                  <div style={{ fontSize: "0.8rem", marginTop: "0.3rem" }}>
                    Taux de changement : {(diffResult.changeRatio * 100).toFixed(1)}% ·
                    Chiffres altérés :{" "}
                    {diffResult.numericChanges.numbersAltered ? "OUI" : "NON"} ·
                    Variation IA : {diffResult.aiShift.delta >= 0 ? "+" : ""}
                    {diffResult.aiShift.delta} pts
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
      {activeTab === "attribution" && (
        <div className="grid-2">
          <section className="panel">
            <h2>Attribution Multimodale — Teste tes Vrais Fichiers &amp; Voix</h2>
            <p className="panel-desc">
              Choisis une modalité ci-dessous pour importer une{" "}
              <strong>vraie image</strong>, une{" "}
              <strong>note vocale / audio (ou enregistrer ta voix au micro)</strong>, une{" "}
              <strong>vidéo</strong>, un <strong>texte</strong> ou du{" "}
              <strong>code</strong>. Veritas sépare P(IA) et P(Famille | IA) avec
              garde-fou <code>INDETERMINATE</code>.
            </p>

            <div className="subtabs" style={{ marginBottom: "1rem" }}>
              {(
                [
                  { id: "text", label: "Texte" },
                  { id: "image", label: "Image" },
                  { id: "audio", label: "Audio / Voix" },
                  { id: "video", label: "Vidéo" },
                  { id: "code", label: "Code" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  className={`subtab ${attrMode === m.id ? "active" : ""}`}
                  onClick={() => setAttrMode(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {attrMode === "text" && (
              <div className="field">
                <label htmlFor="attr-text">Colle ton texte réel à analyser</label>
                <textarea
                  id="attr-text"
                  className="textarea"
                  placeholder="Colle ici un article, un devoir, un email ou une réponse IA..."
                  value={attrInputText}
                  onChange={(e) => setAttrInputText(e.target.value)}
                />
                <div className="actions">
                  <button
                    className="btn btn-primary"
                    disabled={attrLoading || !attrInputText.trim()}
                    onClick={handleAttrManualTextOrCode}
                  >
                    {attrLoading ? "Analyse..." : "Analyser mon texte (9 Questions)"}
                  </button>
                </div>
              </div>
            )}

            {attrMode === "code" && (
              <div className="field">
                <label htmlFor="attr-code">Colle ton code source réel à analyser</label>
                <textarea
                  id="attr-code"
                  className="textarea"
                  placeholder="Colle ici une fonction TypeScript, Python, Java..."
                  value={attrInputCode}
                  onChange={(e) => setAttrInputCode(e.target.value)}
                />
                <div className="actions">
                  <button
                    className="btn btn-primary"
                    disabled={attrLoading || !attrInputCode.trim()}
                    onClick={handleAttrManualTextOrCode}
                  >
                    {attrLoading ? "Analyse..." : "Analyser mon code (9 Questions)"}
                  </button>
                </div>
              </div>
            )}

            {attrMode === "image" && (
              <div className="field">
                <label htmlFor="attr-img">Importer une vraie image (JPG, PNG, WebP)</label>
                <input
                  id="attr-img"
                  type="file"
                  accept="image/*"
                  className="input"
                  disabled={attrLoading}
                  onChange={handleAttrImageUpload}
                />
                {attrImagePreview && (
                  <img
                    src={attrImagePreview}
                    alt="Aperçu image analysée"
                    style={{
                      width: "100%",
                      maxHeight: "170px",
                      objectFit: "contain",
                      borderRadius: "10px",
                      border: "1px solid var(--border-strong)",
                      background: "#020504",
                      marginTop: "0.6rem",
                    }}
                  />
                )}
              </div>
            )}

            {attrMode === "audio" && (
              <div style={{ display: "grid", gap: "0.75rem", marginBottom: "1rem" }}>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor="attr-audio">
                    Importer un fichier audio / note vocale (WAV, MP3, M4A, OGG, WebM)
                  </label>
                  <input
                    id="attr-audio"
                    type="file"
                    accept="audio/*"
                    className="input"
                    disabled={attrLoading}
                    onChange={handleAttrAudioUpload}
                  />
                </div>
                <div className="actions" style={{ marginTop: 0 }}>
                  {!voiceRecording ? (
                    <button
                      className="btn btn-primary"
                      disabled={attrLoading}
                      onClick={startVoiceRecording}
                    >
                      🎙️ Enregistrer ma voix au micro
                    </button>
                  ) : (
                    <button
                      className="btn btn-danger"
                      onClick={stopVoiceRecording}
                    >
                      ⏹️ Arrêter &amp; Analyser ma note vocale
                    </button>
                  )}
                </div>
                {attrAudioUrl && (
                  <audio controls src={attrAudioUrl} style={{ width: "100%", height: "36px" }} />
                )}
                {attrAudioSamples.length > 0 && (
                  <div>
                    <div style={{ fontSize: "0.72rem", color: "var(--muted)", marginBottom: "0.3rem" }}>
                      Forme d&apos;onde PCM extraite ({attrAudioSamples.length} échantillons analysés) :
                    </div>
                    <AudioWaveformCanvas samples={attrAudioSamples} />
                  </div>
                )}
                {voiceError && (
                  <div style={{ fontSize: "0.8rem", color: "var(--warn)" }}>
                    {voiceError}
                  </div>
                )}
              </div>
            )}

            {attrMode === "video" && (
              <div className="field">
                <label htmlFor="attr-video">Importer une vraie vidéo (MP4, WebM, MOV)</label>
                <input
                  id="attr-video"
                  type="file"
                  accept="video/*"
                  className="input"
                  disabled={attrLoading}
                  onChange={handleAttrVideoUpload}
                />
                {attrVideoFrames.length > 0 && (
                  <div style={{ marginTop: "0.65rem" }}>
                    <div style={{ fontSize: "0.74rem", color: "var(--accent-2)", marginBottom: "0.35rem" }}>
                      {attrVideoFrames.length} frames séquentielles extraites de ta vidéo :
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.45rem" }}>
                      {attrVideoFrames.map((frame, i) => (
                        <div key={i}>
                          <MatrixThumbnail matrix={frame} alt={`Frame ${i + 1}`} />
                          <div style={{ fontSize: "0.68rem", textAlign: "center", color: "var(--muted)", marginTop: "0.2rem" }}>
                            Frame {i + 1}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {attrFileStatus && (
              <div style={{ fontSize: "0.8rem", color: "var(--accent-2)", marginBottom: "0.75rem" }}>
                {attrFileStatus}
              </div>
            )}

            <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: "0.5rem" }}>
              Ou tester rapidement avec un preset :
            </div>
            <div className="actions" style={{ marginTop: "0.4rem" }}>
              <button
                className="btn btn-secondary"
                style={{ padding: "0.45rem 0.75rem", fontSize: "0.78rem" }}
                disabled={attrLoading}
                onClick={() => runAttributionPreset("text_gpt")}
              >
                Preset Texte
              </button>
              <button
                className="btn btn-secondary"
                style={{ padding: "0.45rem 0.75rem", fontSize: "0.78rem" }}
                disabled={attrLoading}
                onClick={() => runAttributionPreset("image_faceswap")}
              >
                Preset Image
              </button>
              <button
                className="btn btn-secondary"
                style={{ padding: "0.45rem 0.75rem", fontSize: "0.78rem" }}
                disabled={attrLoading}
                onClick={() => runAttributionPreset("video_sora")}
              >
                Preset Vidéo
              </button>
              <button
                className="btn btn-secondary"
                style={{ padding: "0.45rem 0.75rem", fontSize: "0.78rem" }}
                disabled={attrLoading}
                onClick={() => runAttributionPreset("audio_clone")}
              >
                Preset Audio
              </button>
              <button
                className="btn btn-secondary"
                style={{ padding: "0.45rem 0.75rem", fontSize: "0.78rem" }}
                disabled={attrLoading}
                onClick={() => runAttributionPreset("code_ai")}
              >
                Preset Code
              </button>
            </div>

            {attrResult && (
              <>
                <div className="metric-grid">
                  <div className="metric-card">
                    <div className="metric-label">AI Generation Likelihood</div>
                    <div className="metric-val">
                      {attrResult.fingerprint.probabilities.aiGenerationLikelihood}%
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">AI Assisted Likelihood</div>
                    <div className="metric-val">
                      {attrResult.fingerprint.probabilities.aiAssistedLikelihood}%
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">AI Content Ratio</div>
                    <div className="metric-val">
                      {attrResult.fingerprint.probabilities.aiContentRatioPercent}%
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">P(Famille | IA)</div>
                    <div className="metric-val" style={{ fontSize: "0.95rem" }}>
                      {
                        attrResult.fingerprint.probabilities
                          .conditionalAttribution.topFamily
                      }
                    </div>
                  </div>
                </div>
                <div className="code-box" style={{ marginTop: "1rem" }}>
                  <div>
                    <strong>Note Probabiliste :</strong>{" "}
                    {
                      attrResult.fingerprint.probabilities
                        .conditionalAttribution.note
                    }
                  </div>
                  {attrResult.fingerprint.deepfakeMetrics && (
                    <div style={{ marginTop: "0.4rem" }}>
                      <strong>Deepfake / Face-Swap :</strong>{" "}
                      {attrResult.fingerprint.deepfakeMetrics.faceSwapSuspected
                        ? "SUSPECTÉ"
                        : "NON"}{" "}
                      (Discontinuité :{" "}
                      {
                        attrResult.fingerprint.deepfakeMetrics
                          .boundaryDiscontinuityScore
                      }
                      /100)
                    </div>
                  )}
                  {attrResult.fingerprint.audioMetrics && (
                    <div style={{ marginTop: "0.4rem" }}>
                      <strong>Indice Clone Vocal :</strong>{" "}
                      {attrResult.fingerprint.audioMetrics.voiceCloneIndex}/100
                    </div>
                  )}
                  {attrResult.fingerprint.videoMetrics && (
                    <div style={{ marginTop: "0.4rem" }}>
                      <strong>Cohérence Temporelle Vidéo :</strong>{" "}
                      {attrResult.fingerprint.videoMetrics.temporalCoherenceScore}
                      /100 ({attrResult.fingerprint.videoMetrics.interFrameAnomalySpikes}{" "}
                      sauts)
                    </div>
                  )}
                </div>
              </>
            )}
          </section>

          <section className="panel">
            <h2>Rapport d’Enquête — Les 9 Questions Forensiques</h2>
            <p className="panel-desc">{attrLabel}</p>
            {!attrResult ? (
              <div className="code-box">
                Cliquez sur une des 5 modalités à gauche pour générer le rapport
                structuré répondant aux 9 questions forensiques.
              </div>
            ) : (
              <div className="code-box">
                <ul className="check-list">
                  {attrResult.questions.map((q) => (
                    <li key={q.id}>
                      <strong>
                        {q.id} [{q.answer}]
                      </strong>{" "}
                      — {q.question}
                      <div style={{ color: "#94a3b8", fontSize: "0.78rem" }}>
                        {q.explanation}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}
      {activeTab === "continuity" && (
        <div style={{ display: "grid", gap: "1.5rem" }}>
          {/* Card 1: Upload & Compare 2 Real Images (A vs B) */}
          <section className="panel">
            <h2>1. Comparer 2 Vraies Images (Source A ↔ Suspecte B)</h2>
            <p className="panel-desc">
              Importe une <strong>Image A (originale)</strong> et une{" "}
              <strong>Image B (recadrée, compressée, retouchée, capture d&apos;écran ou sans rapport)</strong>.
              Veritas calcule l&apos;ADN visuel, distingue un{" "}
              <strong>lien vérifié (SHA-256)</strong> d&apos;une{" "}
              <strong>filiation estimée</strong> et liste les transformations détectées.
            </p>

            <div className="grid-2">
              <div className="bento-card">
                <div className="pillar-num">IMAGE A · SOURCE ORIGINALE</div>
                <div className="field" style={{ marginTop: "0.75rem", marginBottom: "0.5rem" }}>
                  <input
                    type="file"
                    accept="image/*"
                    className="input"
                    onChange={(e) => loadContinuityImage(e, "source")}
                  />
                </div>
                {contSourcePreview ? (
                  <div style={{ marginTop: "0.6rem" }}>
                    <img
                      src={contSourcePreview}
                      alt="Image A Source"
                      style={{
                        width: "100%",
                        maxHeight: "170px",
                        objectFit: "contain",
                        borderRadius: "10px",
                        border: "1px solid var(--border-strong)",
                        background: "#020504",
                      }}
                    />
                    <div style={{ fontSize: "0.78rem", color: "var(--accent-2)", marginTop: "0.35rem" }}>
                      ✓ {contSourceName} (matrice 32×32 extraite)
                    </div>
                  </div>
                ) : (
                  <p style={{ fontSize: "0.82rem", color: "var(--muted)", marginTop: "0.4rem" }}>
                    Choisis une photo JPG/PNG/WebP originale depuis ton appareil.
                  </p>
                )}
              </div>

              <div className="bento-card">
                <div className="pillar-num">IMAGE B · VERSION MODIFIÉE OU SUSPECTE</div>
                <div className="field" style={{ marginTop: "0.75rem", marginBottom: "0.5rem" }}>
                  <input
                    type="file"
                    accept="image/*"
                    className="input"
                    onChange={(e) => loadContinuityImage(e, "candidate")}
                  />
                </div>
                {contCandPreview ? (
                  <div style={{ marginTop: "0.6rem" }}>
                    <img
                      src={contCandPreview}
                      alt="Image B Candidate"
                      style={{
                        width: "100%",
                        maxHeight: "170px",
                        objectFit: "contain",
                        borderRadius: "10px",
                        border: "1px solid var(--border-strong)",
                        background: "#020504",
                      }}
                    />
                    <div style={{ fontSize: "0.78rem", color: "var(--accent-2)", marginTop: "0.35rem" }}>
                      ✓ {contCandName} (matrice 32×32 extraite)
                    </div>
                  </div>
                ) : (
                  <p style={{ fontSize: "0.82rem", color: "var(--muted)", marginTop: "0.4rem" }}>
                    Choisis une version recadrée, compressée, filtrée, ou une autre image.
                  </p>
                )}
              </div>
            </div>

            <div className="actions">
              <button
                className="btn btn-primary"
                disabled={!contSourceMatrix || !contCandMatrix || contCompareLoading}
                onClick={handleCompareTwoImages}
              >
                {contCompareLoading
                  ? "Analyse de la filiation A ↔ B..."
                  : "Comparer la filiation entre Image A et Image B"}
              </button>
            </div>

            {contCompareResult && (
              <div style={{ marginTop: "1rem" }}>
                <div
                  className={`verdict ${
                    contCompareResult.linkType === "UNRELATED" ? "fail" : "ok"
                  }`}
                >
                  <strong>
                    Verdict : {contCompareResult.linkType} — Score de Continuité :{" "}
                    {contCompareResult.continuityScore}%
                  </strong>
                  <div style={{ fontSize: "0.84rem", marginTop: "0.3rem" }}>
                    {contCompareResult.proofNote}
                  </div>
                </div>
                <div className="metric-grid">
                  <div className="metric-card">
                    <div className="metric-label">Similarité dHash</div>
                    <div className="metric-val">{contCompareResult.dHashSimilarity}%</div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">Similarité aHash</div>
                    <div className="metric-val">{contCompareResult.aHashSimilarity}%</div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">Recadrage Central</div>
                    <div className="metric-val">{contCompareResult.centralCropSimilarity}%</div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">Histogramme</div>
                    <div className="metric-val">{contCompareResult.histogramSimilarity}%</div>
                  </div>
                </div>
                {contCompareResult.estimatedTransformations.length > 0 && (
                  <div className="code-box" style={{ marginTop: "0.85rem" }}>
                    <strong>Transformations inférées :</strong>{" "}
                    <code>{contCompareResult.estimatedTransformations.join(", ")}</code>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Card 2: Automatic 20-Transform + 5-Distractor Stress Benchmark */}
          <section className="panel">
            <h2>2. Benchmark Automatique : 20 Transformations + 5 Distracteurs</h2>
            <p className="panel-desc">
              Importe <strong>n&apos;importe quelle photo ci-dessous</strong> :
              Veritas génère automatiquement <strong>20 versions transformées</strong>{" "}
              (luminosité, contraste, gamma, JPEG, flou, bruit, recadrage 10 %/18 %,
              retouche Photoshop, Moiré écran, chaînes combinées) +{" "}
              <strong>5 images sans rapport</strong>, puis mesure le{" "}
              <strong>Veritas Robustness Index</strong>.
            </p>

            <div className="bento-card" style={{ marginBottom: "1rem" }}>
              <div className="pillar-num">IMAGE À SOUMETTRE AUX 20 TRANSFORMATIONS</div>
              <div className="field" style={{ marginTop: "0.6rem", marginBottom: "0.5rem" }}>
                <input
                  type="file"
                  accept="image/*"
                  className="input"
                  onChange={(e) => loadContinuityImage(e, "source")}
                />
              </div>
              {contSourcePreview ? (
                <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", marginTop: "0.5rem" }}>
                  <img
                    src={contSourcePreview}
                    alt="Image Benchmark"
                    style={{
                      width: "72px",
                      height: "72px",
                      objectFit: "cover",
                      borderRadius: "10px",
                      border: "1px solid var(--border-strong)",
                    }}
                  />
                  <div style={{ fontSize: "0.82rem" }}>
                    <strong style={{ color: "var(--accent-2)" }}>✓ Prête : {contSourceName}</strong>
                    <div style={{ color: "var(--muted)", marginTop: "0.2rem" }}>
                      Clique sur le bouton vert ci-dessous pour lancer les 20 transformations + 5 distracteurs sur cette image.
                    </div>
                  </div>
                </div>
              ) : (
                <p style={{ fontSize: "0.82rem", color: "var(--muted)", marginTop: "0.3rem" }}>
                  Importe une image JPG/PNG/WebP ici (ou utilise le bouton Démo 1 clic).
                </p>
              )}
            </div>

            <div className="actions">
              <button
                className="btn btn-primary"
                onClick={() => handleRunContinuity20(true)}
                disabled={contLoading || !contSourceMatrix}
              >
                {contLoading
                  ? "Reconstruction en cours..."
                  : contSourceMatrix
                    ? `Lancer les 20 Transformations + 5 Distracteurs sur "${contSourceName}"`
                    : "Choisis une image ci-dessus pour lancer sur ta photo"}
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => handleRunContinuity20(false)}
                disabled={contLoading}
              >
                Lancer sur l&apos;image de référence (Démo 1 clic)
              </button>
            </div>

          {contReport && (
            <>
              <div className="metric-grid">
                <div className="metric-card">
                  <div className="metric-label">Filiations Retrouvées</div>
                  <div className="metric-val">
                    {contReport.recoveredLineages} / {contReport.transformedTotal} (
                    {contReport.recoveryRatePercent}%)
                  </div>
                </div>
                <div className="metric-card">
                  <div className="metric-label">Faux Rapprochements</div>
                  <div className="metric-val">
                    {contReport.falseMatches} / {contReport.distractorTotal} (
                    {contReport.falseMatchRatePercent}%)
                  </div>
                </div>
                <div className="metric-card">
                  <div className="metric-label">Veritas Robustness Index</div>
                  <div className="metric-val">
                    {contReport.veritasRobustnessIndex} / 100
                  </div>
                </div>
                <div className="metric-card">
                  <div className="metric-label">SHA-256 Source</div>
                  <div className="metric-val" style={{ fontSize: "0.85rem" }}>
                    {contReport.sourceSha256.slice(0, 14)}…
                  </div>
                </div>
              </div>

              <div style={{ marginTop: "1.25rem" }}>
                <div style={{ fontSize: "0.86rem", fontWeight: 700, marginBottom: "0.65rem", color: "var(--accent-2)" }}>
                  Galerie Visuelle Générée — Les 20 Versions Transformées de ton Image + 5 Distracteurs :
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(165px, 1fr))",
                    gap: "0.75rem",
                  }}
                >
                  {contReport.entries.map((e) => {
                    const isDistractor = e.category === "distractor";
                    const borderColor =
                      e.linkType === "VERIFIED_LINK"
                        ? "#00e5cc"
                        : e.linkType === "INFERRED_LINEAGE"
                          ? "rgba(16, 185, 129, 0.55)"
                          : "rgba(248, 113, 113, 0.45)";
                    return (
                      <div
                        key={e.id}
                        style={{
                          background: "rgba(4, 10, 8, 0.9)",
                          border: `1px solid ${borderColor}`,
                          borderRadius: "12px",
                          padding: "0.6rem",
                          display: "flex",
                          flexDirection: "column",
                          gap: "0.4rem",
                        }}
                      >
                        <MatrixThumbnail matrix={e.previewMatrix} alt={e.label} />
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.72rem" }}>
                          <code style={{ color: "var(--accent-2)", fontWeight: 700 }}>{e.id}</code>
                          <strong style={{ color: isDistractor ? "var(--danger)" : "var(--ok)" }}>
                            {e.continuityScore}%
                          </strong>
                        </div>
                        <div style={{ fontSize: "0.76rem", fontWeight: 600, lineHeight: 1.25 }}>
                          {e.label}
                        </div>
                        <div style={{ fontSize: "0.68rem", color: "var(--muted)" }}>
                          {e.correct ? "✅" : "⚠️"} {e.linkType}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="code-box" style={{ marginTop: "1rem" }}>
                <strong>
                  Veritas Lineage Graph (VERIFIED_LINK = preuve SHA-256 ·
                  INFERRED_LINEAGE = filiation estimée · UNRELATED = rejeté) :
                </strong>
                <ul className="check-list">
                  {contReport.entries.map((e) => (
                    <li key={e.id}>
                      {e.correct ? "✅" : "⚠️"} <code>{e.id}</code> [{e.linkType}]{" "}
                      <strong>{e.label}</strong> — Continuité :{" "}
                      <strong>{e.continuityScore}%</strong>
                      {e.estimatedTransformations.length > 0 && (
                        <span>
                          {" "}
                          · Transformations inférées :{" "}
                          <code>{e.estimatedTransformations.join(", ")}</code>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </section>
        </div>
      )}
      {activeTab === "evidence" && (
        <section className="panel">
          <h2>{t.headings.evidenceTitle}</h2>
          <p className="panel-desc">{t.headings.evidenceDesc}</p>

          <div className="bento-card" style={{ marginBottom: "1rem" }}>
            <div className="pillar-num">CONSTRUIRE TON PROPRE DOSSIER D&apos;ENQUÊTE (PREUVE A vs PREUVE B)</div>
            <div className="grid-2" style={{ marginTop: "0.75rem", gap: "1rem" }}>
              <div>
                <div className="field">
                  <label>Lieu Preuve A</label>
                  <select
                    className="select"
                    value={evCityA}
                    onChange={(e) => setEvCityA(e.target.value as "paris" | "libreville" | "istanbul" | "newyork")}
                  >
                    <option value="paris">Paris (48.85°N, 2.35°E)</option>
                    <option value="libreville">Libreville (0.41°N, 9.46°E)</option>
                    <option value="istanbul">Istanbul (41.00°N, 28.97°E)</option>
                    <option value="newyork">New York (40.71°N, -74.00°W)</option>
                  </select>
                </div>
                <div className="field">
                  <label>Horodatage Preuve A (ISO)</label>
                  <input className="input" value={evTimeA} onChange={(e) => setEvTimeA(e.target.value)} />
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Météo A &amp; Angle lumière A ({evLightA}°)</label>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <select
                      className="select"
                      value={evWeatherA}
                      onChange={(e) => setEvWeatherA(e.target.value as "sunny" | "rainy" | "cloudy")}
                    >
                      <option value="sunny">Ensoleillé</option>
                      <option value="rainy">Pluvieux</option>
                      <option value="cloudy">Nuageux</option>
                    </select>
                    <input
                      type="number"
                      className="input"
                      style={{ maxWidth: "95px" }}
                      min={0}
                      max={360}
                      value={evLightA}
                      onChange={(e) => setEvLightA(Number(e.target.value))}
                    />
                  </div>
                </div>
              </div>

              <div>
                <div className="field">
                  <label>Lieu Preuve B</label>
                  <select
                    className="select"
                    value={evCityB}
                    onChange={(e) => setEvCityB(e.target.value as "paris" | "libreville" | "istanbul" | "newyork")}
                  >
                    <option value="paris">Paris (48.85°N, 2.35°E)</option>
                    <option value="libreville">Libreville (0.41°N, 9.46°E)</option>
                    <option value="istanbul">Istanbul (41.00°N, 28.97°E)</option>
                    <option value="newyork">New York (40.71°N, -74.00°W)</option>
                  </select>
                </div>
                <div className="field">
                  <label>Horodatage Preuve B (ISO)</label>
                  <input className="input" value={evTimeB} onChange={(e) => setEvTimeB(e.target.value)} />
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Météo B &amp; Angle lumière B ({evLightB}°)</label>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <select
                      className="select"
                      value={evWeatherB}
                      onChange={(e) => setEvWeatherB(e.target.value as "sunny" | "rainy" | "cloudy")}
                    >
                      <option value="sunny">Ensoleillé</option>
                      <option value="rainy">Pluvieux</option>
                      <option value="cloudy">Nuageux</option>
                    </select>
                    <input
                      type="number"
                      className="input"
                      style={{ maxWidth: "95px" }}
                      min={0}
                      max={360}
                      value={evLightB}
                      onChange={(e) => setEvLightB(Number(e.target.value))}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid-2" style={{ marginTop: "0.85rem", gap: "1rem", alignItems: "end" }}>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>Pièce visuelle réelle pour OOD &amp; Dispute Protocol (optionnel)</label>
                <input
                  type="file"
                  accept="image/*"
                  className="input"
                  onChange={handleEvImageUpload}
                />
                {evImageName && (
                  <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", marginTop: "0.45rem" }}>
                    {evImagePreview && (
                      <img
                        src={evImagePreview}
                        alt={evImageName}
                        style={{
                          width: "56px",
                          height: "56px",
                          objectFit: "cover",
                          borderRadius: "8px",
                          border: "1px solid var(--border-strong)",
                        }}
                      />
                    )}
                    <div style={{ fontSize: "0.75rem", color: "var(--accent-2)" }}>
                      ✓ {evImageName}
                    </div>
                  </div>
                )}
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={evAudioMismatch}
                    onChange={(e) => setEvAudioMismatch(e.target.checked)}
                  />
                  Simuler incohérence Audio / Visuel (sirène sur rue calme)
                </label>
              </div>
            </div>

            <div className="actions">
              <button
                className="btn btn-primary"
                disabled={evLoading}
                onClick={runCustomEvidenceInvestigation}
              >
                {evLoading ? "Enquête en cours..." : "Lancer l'Enquête sur mon dossier (Reality Gap + OOD + Dispute)"}
              </button>
              <button
                className="btn btn-secondary"
                disabled={evLoading}
                onClick={() => runEvidenceScenario("consistent")}
              >
                {t.actions.runEvidenceOk}
              </button>
              <button
                className="btn btn-danger"
                disabled={evLoading}
                onClick={() => runEvidenceScenario("conflict")}
              >
                {t.actions.runEvidenceConflict}
              </button>
            </div>
          </div>

          {evResult && (
            <div className="grid-2" style={{ marginTop: "1rem" }}>
              <div className="code-box">
                <strong>
                  1. Reality Consistency Engine (Score :{" "}
                  {evResult.realityReport?.consistencyScore ?? 100}/100)
                </strong>
                {evResult.realityReport?.contradictions.length === 0 ? (
                  <div style={{ color: "#34d399", marginTop: "0.4rem" }}>
                    ✅ Aucune contradiction spatiale, temporelle, physique ou
                    documentaire détectée.
                  </div>
                ) : (
                  <ul className="check-list">
                    {evResult.realityReport?.contradictions.map((c, idx) => (
                      <li key={idx}>
                        ❌ <strong>[{c.subsystem}]</strong> {c.detail}
                        <div style={{ color: "#94a3b8", fontSize: "0.76rem" }}>
                          Explication alternative : {c.alternativeExplanation}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="code-box">
                <strong>
                  2. Unknown Pattern OOD :{" "}
                  {evResult.unknownPatternReport?.isOutOfDistribution
                    ? `NOVELTY (${evResult.unknownPatternReport.candidateClusterId})`
                    : evResult.unknownPatternReport?.nearestKnownCluster}
                </strong>
                <div style={{ marginTop: "0.3rem", color: "#94a3b8" }}>
                  Distance OOD : {evResult.unknownPatternReport?.oodDistanceScore} —{" "}
                  {evResult.unknownPatternReport?.note}
                </div>
                <div style={{ marginTop: "0.8rem" }}>
                  <strong>
                    3. Independent Dispute Protocol :{" "}
                    {evResult.disputeReport?.consensus}
                  </strong>
                  <ul className="check-list">
                    {evResult.disputeReport?.engineVerdicts.map((v) => (
                      <li key={v.engineName}>
                        • <strong>{v.engineName}</strong> : [{v.verdict}] (
                        {v.score}/100) — {v.rationale}
                      </li>
                    ))}
                  </ul>
                  <div style={{ marginTop: "0.4rem", color: "#fbbf24" }}>
                    {evResult.disputeReport?.revisedConclusion}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      )}
      {activeTab === "capture" && (
        <section className="panel">
          <h2>{t.headings.captureTitle}</h2>
          <p className="panel-desc">{t.headings.captureDesc}</p>

          <div className="bento-card" style={{ marginBottom: "1rem" }}>
            <div className="pillar-num">TESTER SUR TON PROPRE FICHIER (IMAGE, AUDIO, VIDÉO OU PDF)</div>
            <div className="field" style={{ marginTop: "0.6rem", marginBottom: "0.6rem" }}>
              <input
                type="file"
                accept="image/*,audio/*,video/*,.pdf"
                className="input"
                onChange={handleCaptureFileUpload}
              />
            </div>
            {capFileName && (
              <div style={{ fontSize: "0.8rem", color: "var(--accent-2)", marginBottom: "0.5rem" }}>
                ✓ Fichier découpé en 4 segments cryptographiques : {capFileName}
              </div>
            )}
            <div className="actions" style={{ marginTop: "0.4rem" }}>
              <button
                className="btn btn-primary"
                disabled={capLoading || !capFileChunks}
                onClick={() => runCaptureOnUploadedFile(false)}
              >
                Sceller &amp; Vérifier mon fichier intact
              </button>
              <button
                className="btn btn-danger"
                disabled={capLoading || !capFileChunks}
                onClick={() => runCaptureOnUploadedFile(true)}
              >
                Altérer le Segment 3 de mon fichier (Test)
              </button>
            </div>
          </div>

          <div className="actions">
            <button
              className="btn btn-secondary"
              disabled={capLoading}
              onClick={() => runCaptureScenario("intact")}
            >
              {t.actions.runCaptureIntact}
            </button>
            <button
              className="btn btn-secondary"
              disabled={capLoading}
              onClick={() => runCaptureScenario("tampered")}
            >
              {t.actions.runCaptureTampered}
            </button>
          </div>

          {capReport && (
            <>
              <div
                className={`verdict ${
                  capReport.overallVerdict === "INTACT" ? "ok" : "fail"
                }`}
              >
                <strong>
                  Verdict : {capReport.overallVerdict} — Intégrité Temporelle :{" "}
                  {capReport.integrityPercent}% ({capReport.validSegments}/
                  {capReport.totalExpectedSegments} segments valides)
                </strong>
                <div style={{ fontSize: "0.82rem", marginTop: "0.3rem" }}>
                  {capReport.attestationNote}
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: `repeat(${Math.max(1, capReport.timeline.length)}, 1fr)`,
                  gap: "0.5rem",
                  marginTop: "1rem",
                }}
              >
                {capReport.timeline.map((seg) => {
                  const bg =
                    seg.status === "VALID"
                      ? "rgba(52, 211, 153, 0.2)"
                      : seg.status === "MISSING"
                        ? "rgba(251, 191, 36, 0.2)"
                        : "rgba(248, 113, 113, 0.22)";
                  const border =
                    seg.status === "VALID"
                      ? "#34d399"
                      : seg.status === "MISSING"
                        ? "#fbbf24"
                        : "#f87171";
                  return (
                    <div
                      key={seg.index}
                      style={{
                        background: bg,
                        border: `1px solid ${border}`,
                        borderRadius: "10px",
                        padding: "0.75rem",
                        fontSize: "0.82rem",
                      }}
                    >
                      <strong>Segment {seg.index}</strong>
                      <div>{seg.status}</div>
                      <div style={{ fontSize: "0.74rem", color: "#cbd5e1" }}>
                        {seg.detail}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}
      </main>
    </div>
  );
}
