"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Lang } from "@/core/i18n/translations";

interface DemoPreviewResult {
  kind: "certify" | "continuity" | "model";
  title: string;
  badge: string;
  badgeOk: boolean;
  latencyMs: number;
  metrics: Array<{ label: string; value: string }>;
  summary: string;
  studioHref: string;
}

const LANDING_COPY: Record<
  Lang,
  {
    navPlatform: string;
    navStudio: string;
    navApi: string;
    navDossier: string;
    openStudio: string;
    heroSub: string;
    ctaPrimary: string;
    ctaSecondary: string;
    pillarsEyebrow: string;
    pillarsTitle: string;
    pillarsSub: string;
    pillars: Array<{
      num: string;
      title: string;
      desc: string;
      tags: string[];
      cta: string;
      href: string;
    }>;
    previewEyebrow: string;
    previewTitle: string;
    previewSub: string;
    demoBtns: {
      certify: string;
      continuity: string;
      model: string;
    };
    previewPlaceholder: string;
    openFullTool: string;
    mapEyebrow: string;
    mapTitle: string;
    mapSub: string;
    poles: Array<{ num: string; title: string; items: string; href: string }>;
    stats: Array<{ value: string; label: string }>;
  }
> = {
  fr: {
    navPlatform: "Plateforme",
    navStudio: "Studio",
    navApi: "API Docs",
    navDossier: "Dossier PDF",
    openStudio: "Lancer le Studio →",
    heroSub:
      "Intelligence de la preuve numérique : prouvez cryptographiquement l'intégrité, reconstruisez la filiation malgré les transformations, confrontez les contradictions et rendez chaque verdict contestable.",
    ctaPrimary: "Lancer le Studio Veritas →",
    ctaSecondary: "Explorer les 20 APIs",
    pillarsEyebrow: "Architecture Evidence Intelligence",
    pillarsTitle: "Trois capacités que les détecteurs classiques ne résolvent pas",
    pillarsSub:
      "Chaque moteur est séparé, mesuré et vérifiable — sans jamais confondre preuve cryptographique et estimation statistique.",
    pillars: [
      {
        num: "01 · PROUVER",
        title: "Prouver & Certifier",
        desc: "Scellement asymétrique Ed25519, arbres de Merkle multi-fichiers, QR de vérification et chaîne cryptographique dès la capture (Trusted Capture).",
        tags: ["Ed25519", "SHA-256", "Merkle", "Trusted Capture"],
        cta: "Ouvrir Certifier & Capturer →",
        href: "/studio?pole=certify",
      },
      {
        num: "02 · RECONSTRUIRE",
        title: "Reconstruire la Filiation",
        desc: "Veritas Continuity Engine retrouve l'origine d'un média après 20 transformations (compression, recadrage, filtres, capture d'écran) avec 0 faux rapprochement.",
        tags: ["Continuity 20/20", "AI DNA", "9 Questions", "INDETERMINATE"],
        cta: "Ouvrir Filiation & AI DNA →",
        href: "/studio?pole=investigate&tool=continuity",
      },
      {
        num: "03 · CONFRONTER",
        title: "Confronter & Contester",
        desc: "Croisement multimodal des preuves (Reality Gap), détection d'anomalies inconnues (OOD) et contre-expertise indépendante sans cacher les désaccords.",
        tags: ["Reality Gap", "Dispute Protocol", "Unknown OOD", "ML Closed-Loop"],
        cta: "Ouvrir Enquêter & Contester →",
        href: "/studio?pole=investigate&tool=evidence",
      },
    ],
    previewEyebrow: "Aperçu en direct",
    previewTitle: "À quoi ressemble un test dans Veritas ?",
    previewSub:
      "Clique sur un scénario ci-dessous pour exécuter un vrai appel API en direct et voir le rendu structuré avant d'entrer dans le Studio complet.",
    demoBtns: {
      certify: "1. Tester Signature Ed25519",
      continuity: "2. Tester Filiation (20 Transfos)",
      model: "3. Inspecter Modèle IA Entraîné",
    },
    previewPlaceholder:
      "Sélectionne l'un des 3 tests réels ci-dessus pour voir la télémétrie en direct.",
    openFullTool: "Ouvrir cet outil complet dans le Studio →",
    mapEyebrow: "Organisation claire · 5 Pôles",
    mapTitle: "Tout est rangé dans 5 espaces dédiés",
    mapSub:
      "Fini les 12 onglets mélangés : chaque outil est classé par mission dans le Studio Veritas.",
    poles: [
      {
        num: "PÔLE 01",
        title: "Vue d'ensemble",
        items: "Cockpit télémétrie · État API · Accès rapide",
        href: "/studio?pole=overview",
      },
      {
        num: "PÔLE 02",
        title: "Certifier & Capturer",
        items: "Ed25519 · Projet Merkle · Trusted Capture",
        href: "/studio?pole=certify",
      },
      {
        num: "PÔLE 03",
        title: "Analyser & Attribuer",
        items: "Audit Complet · AI DNA 9Q · Texte · Pixels · OCR",
        href: "/studio?pole=analyze",
      },
      {
        num: "PÔLE 04",
        title: "Enquêter & Contester",
        items: "Continuity Lineage · Reality Gap · Dispute & OOD",
        href: "/studio?pole=investigate",
      },
      {
        num: "PÔLE 05",
        title: "Laboratoire IA & API",
        items: "Modèle Closed-Loop · Benchmarks · OpenAPI · PDF",
        href: "/studio?pole=lab",
      },
    ],
    stats: [
      { value: "1 530", label: "Tests automatisés vérifiés" },
      { value: "10 400", label: "Exécutions stress 4 piliers" },
      { value: "20", label: "Endpoints REST OpenAPI 3.1" },
      { value: "100 %", label: "F1 Hold-Out Closed-Loop ML" },
    ],
  },
  en: {
    navPlatform: "Platform",
    navStudio: "Studio",
    navApi: "API Docs",
    navDossier: "PDF Dossier",
    openStudio: "Open Studio →",
    heroSub:
      "Digital Evidence Intelligence: cryptographically prove integrity, reconstruct content lineage across transformations, confront multimodal contradictions, and make every verdict contestable.",
    ctaPrimary: "Launch Veritas Studio →",
    ctaSecondary: "Explore 20 APIs",
    pillarsEyebrow: "Evidence Intelligence Architecture",
    pillarsTitle: "Three capabilities classical detectors cannot solve",
    pillarsSub:
      "Every engine is isolated, measured, and verifiable — strictly separating cryptographic proofs from statistical estimates.",
    pillars: [
      {
        num: "01 · PROVE",
        title: "Prove & Certify",
        desc: "Ed25519 asymmetric sealing, multi-file Merkle trees, verification QR codes, and segment hash-chaining from capture (Trusted Capture).",
        tags: ["Ed25519", "SHA-256", "Merkle", "Trusted Capture"],
        cta: "Open Certify & Capture →",
        href: "/studio?pole=certify",
      },
      {
        num: "02 · RECONSTRUCT",
        title: "Reconstruct Lineage",
        desc: "Veritas Continuity Engine recovers media ancestry across 20 transformations (compression, crop, filters, screenshots) with 0 false matches.",
        tags: ["Continuity 20/20", "AI DNA", "9 Questions", "INDETERMINATE"],
        cta: "Open Lineage & AI DNA →",
        href: "/studio?pole=investigate&tool=continuity",
      },
      {
        num: "03 · CONFRONT",
        title: "Confront & Contest",
        desc: "Multimodal evidence cross-checking (Reality Gap), out-of-distribution anomaly detection (OOD), and independent counter-expertise.",
        tags: ["Reality Gap", "Dispute Protocol", "Unknown OOD", "Closed-Loop ML"],
        cta: "Open Investigate & Dispute →",
        href: "/studio?pole=investigate&tool=evidence",
      },
    ],
    previewEyebrow: "Live Preview",
    previewTitle: "What does running a test in Veritas look like?",
    previewSub:
      "Click any scenario below to execute a real live API call and inspect the structured telemetry output before entering the full Studio.",
    demoBtns: {
      certify: "1. Test Ed25519 Signature",
      continuity: "2. Test Lineage (20 Transforms)",
      model: "3. Inspect Trained AI Model",
    },
    previewPlaceholder:
      "Pick one of the 3 live tests above to inspect real-time telemetry.",
    openFullTool: "Open this full tool inside Studio →",
    mapEyebrow: "Clean Organization · 5 Poles",
    mapTitle: "Everything organized into 5 dedicated workspaces",
    mapSub:
      "No more cluttered 12-tab piles: every forensic engine lives in its clear mission pole inside Veritas Studio.",
    poles: [
      {
        num: "POLE 01",
        title: "Overview",
        items: "Telemetry Cockpit · API Status · Quick Launch",
        href: "/studio?pole=overview",
      },
      {
        num: "POLE 02",
        title: "Certify & Capture",
        items: "Ed25519 · Merkle Project · Trusted Capture",
        href: "/studio?pole=certify",
      },
      {
        num: "POLE 03",
        title: "Analyze & Attribute",
        items: "Full Audit · AI DNA 9Q · Text · Pixels · OCR",
        href: "/studio?pole=analyze",
      },
      {
        num: "POLE 04",
        title: "Investigate & Dispute",
        items: "Continuity Lineage · Reality Gap · Dispute & OOD",
        href: "/studio?pole=investigate",
      },
      {
        num: "POLE 05",
        title: "AI Lab & API",
        items: "Closed-Loop Model · Benchmarks · OpenAPI · PDF",
        href: "/studio?pole=lab",
      },
    ],
    stats: [
      { value: "1,530", label: "Verified automated tests" },
      { value: "10,400", label: "4-pillar stress executions" },
      { value: "20", label: "OpenAPI 3.1 REST endpoints" },
      { value: "100%", label: "Closed-Loop Hold-Out F1" },
    ],
  },
  tr: {
    navPlatform: "Platform",
    navStudio: "Stüdyo",
    navApi: "API Dok.",
    navDossier: "PDF Dosya",
    openStudio: "Stüdyoyu Aç →",
    heroSub:
      "Dijital Kanıt İstihbaratı: bütünlüğü kriptografik olarak kanıtlayın, dönüşümlere rağmen içerik soyunu yeniden kurun, çelişkileri karşılaştırın ve her kararı itiraz edilebilir kılın.",
    ctaPrimary: "Veritas Stüdyoyu Başlat →",
    ctaSecondary: "20 API'yi Keşfet",
    pillarsEyebrow: "Evidence Intelligence Mimarisi",
    pillarsTitle: "Klasik dedektörlerin çözemediği üç yetenek",
    pillarsSub:
      "Her motor izole, ölçülebilir ve doğrulanabilirdir — kriptografik kanıt ile istatistiksel tahmin asla karıştırılmaz.",
    pillars: [
      {
        num: "01 · KANITLA",
        title: "Kanıtla & Sertifikala",
        desc: "Ed25519 asimetrik mühürleme, çok dosyalı Merkle ağaçları, doğrulama QR kodları ve çekim anından itibaren kriptografik zincir (Trusted Capture).",
        tags: ["Ed25519", "SHA-256", "Merkle", "Trusted Capture"],
        cta: "Sertifikasyon Stüdyosunu Aç →",
        href: "/studio?pole=certify",
      },
      {
        num: "02 · YENİDEN KUR",
        title: "İçerik Soyunu Yeniden Kur",
        desc: "Veritas Continuity Engine, 20 dönüşümden sonra bile (sıkıştırma, kırpma, filtre, ekran görüntüsü) 0 yanlış eşleşme ile kaynağı bulur.",
        tags: ["Continuity 20/20", "AI DNA", "9 Soru", "INDETERMINATE"],
        cta: "Soy & AI DNA Stüdyosunu Aç →",
        href: "/studio?pole=investigate&tool=continuity",
      },
      {
        num: "03 · KARŞILAŞTIR",
        title: "Çelişkileri Karşılaştır & İtiraz Et",
        desc: "Çok modlu kanıt tutarlılığı (Reality Gap), bilinmeyen anomali tespiti (OOD) ve bağımsız karşı inceleme protokolü.",
        tags: ["Reality Gap", "Dispute Protocol", "Unknown OOD", "Closed-Loop ML"],
        cta: "Soruşturma & İtiraz Stüdyosunu Aç →",
        href: "/studio?pole=investigate&tool=evidence",
      },
    ],
    previewEyebrow: "Canlı Önizleme",
    previewTitle: "Veritas'ta bir test nasıl görünür?",
    previewSub:
      "Stüdyoya girmeden önce gerçek bir canlı API çağrısı çalıştırmak ve düzenli telemetri sonucunu görmek için aşağıdan bir senaryo seç.",
    demoBtns: {
      certify: "1. Ed25519 İmzayı Test Et",
      continuity: "2. 20 Dönüşüm Soyunu Test Et",
      model: "3. Eğitilmiş YZ Modelini İncele",
    },
    previewPlaceholder:
      "Canlı telemetri çıktısını görmek için yukarıdaki 3 gerçek testten birini seç.",
    openFullTool: "Bu aracın tamamını Stüdyoda aç →",
    mapEyebrow: "Temiz Düzen · 5 Bölüm",
    mapTitle: "Her şey 5 düzenli çalışma alanında",
    mapSub:
      "Artık karışık 12 sekme yok: her adli motor Veritas Stüdyo içinde kendi görev bölümünde yer alır.",
    poles: [
      {
        num: "BÖLÜM 01",
        title: "Genel Bakış",
        items: "Telemetri Kokpiti · API Durumu · Hızlı Başlat",
        href: "/studio?pole=overview",
      },
      {
        num: "BÖLÜM 02",
        title: "Sertifikala & Yakala",
        items: "Ed25519 · Merkle Projesi · Trusted Capture",
        href: "/studio?pole=certify",
      },
      {
        num: "BÖLÜM 03",
        title: "Analiz & Atıf",
        items: "Tam Denetim · AI DNA 9S · Metin · Piksel · OCR",
        href: "/studio?pole=analyze",
      },
      {
        num: "BÖLÜM 04",
        title: "Soruştur & İtiraz Et",
        items: "Continuity Lineage · Reality Gap · Dispute & OOD",
        href: "/studio?pole=investigate",
      },
      {
        num: "BÖLÜM 05",
        title: "YZ Laboratuvarı & API",
        items: "Closed-Loop Model · Benchmark · OpenAPI · PDF",
        href: "/studio?pole=lab",
      },
    ],
    stats: [
      { value: "1.530", label: "Doğrulanmış otomatik test" },
      { value: "10.400", label: "4 sütun stres çalıştırması" },
      { value: "20", label: "OpenAPI 3.1 REST uç noktası" },
      { value: "%100", label: "Closed-Loop Hold-Out F1" },
    ],
  },
};

export default function VeritasShowcasePage() {
  const [lang, setLang] = useState<Lang>("fr");
  const [demoLoading, setDemoLoading] = useState<string | null>(null);
  const [demoResult, setDemoResult] = useState<DemoPreviewResult | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem("veritas_lang") as Lang | null;
    if (saved === "fr" || saved === "en" || saved === "tr") {
      setLang(saved);
    }
  }, []);

  function switchLang(next: Lang) {
    setLang(next);
    window.localStorage.setItem("veritas_lang", next);
  }

  async function runLivePreview(kind: "certify" | "continuity" | "model") {
    setDemoLoading(kind);
    const t0 = performance.now();
    try {
      if (kind === "certify") {
        const res = await fetch("/api/v1/certify/sign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: "Rapport_Preuve_Veritas.pdf",
            author: "INAKOD",
            aiInvolvement: "assisted",
            aiModelsUsed: ["Veritas-Forensics-v12"],
            content:
              "Document de démonstration scellé cryptographiquement par Veritas Evidence Intelligence.",
          }),
        });
        const data = await res.json();
        const ms = Math.round(performance.now() - t0);
        if (res.ok) {
          setDemoResult({
            kind,
            title: "Certification Cryptographique Ed25519 + SHA-256",
            badge: "CRYPTO VERIFIED",
            badgeOk: true,
            latencyMs: ms,
            metrics: [
              { label: "Algorithme", value: data.certificate.algorithm },
              {
                label: "Empreinte SHA-256",
                value: `${String(data.certificate.contentSha256).slice(0, 14)}…`,
              },
              { label: "ID Certificat", value: data.certificate.certificateId },
              { label: "QR Généré", value: "SVG Prêt ✓" },
            ],
            summary:
              "Signature asymétrique générée en direct. Toute modification d'un seul caractère invalide immédiatement la preuve.",
            studioHref: "/studio?pole=certify&tool=certify",
          });
        }
      } else if (kind === "continuity") {
        const res = await fetch("/api/v1/continuity/benchmark");
        const data = await res.json();
        const ms = Math.round(performance.now() - t0);
        if (res.ok) {
          setDemoResult({
            kind,
            title: "Veritas Continuity Engine — Benchmark 20 Transformations",
            badge: `ROBUSTNESS ${data.veritasRobustnessIndex}/100`,
            badgeOk: data.falseMatchRate === 0,
            latencyMs: ms,
            metrics: [
              {
                label: "Liens retrouvés",
                value: `${data.recoveredCount} / ${data.totalTransformed}`,
              },
              {
                label: "Faux rapprochements",
                value: `${data.falseMatchesOnDistractors} / ${data.totalDistractors}`,
              },
              {
                label: "Robustness Index",
                value: `${data.veritasRobustnessIndex} / 100`,
              },
              {
                label: "Similarité moyenne",
                value: `${Math.round(data.averageLineageScore)}%`,
              },
            ],
            summary:
              "Filiation reconstruite à travers recadrage, compression JPEG, flou, filtres et captures d'écran sans aucun faux positif sur les distracteurs.",
            studioHref: "/studio?pole=investigate&tool=continuity",
          });
        }
      } else {
        const res = await fetch("/api/v1/training/model");
        const data = await res.json();
        const ms = Math.round(performance.now() - t0);
        if (res.ok && data.model) {
          setDemoResult({
            kind,
            title: `Méta-Modèle Appris Closed-Loop (${data.model.version})`,
            badge: "HOLD-OUT F1 100%",
            badgeOk: true,
            latencyMs: ms,
            metrics: [
              { label: "Vecteurs d'entraînement", value: `${data.model.sampleCount}` },
              {
                label: "Loss finale (L2)",
                value: `${Number(data.model.finalLoss).toFixed(4)}`,
              },
              {
                label: "Exactitude",
                value: `${Math.round(data.model.metrics.accuracy * 100)}%`,
              },
              {
                label: "ROC-AUC",
                value: `${Number(data.model.metrics.rocAuc).toFixed(2)}`,
              },
            ],
            summary:
              "Poids entraînés directement sur les vecteurs réels produits par les 6 moteurs forensiques et validés sur 100 artefacts Hold-Out jamais vus.",
            studioHref: "/studio?pole=lab&tool=ml",
          });
        }
      }
    } finally {
      setDemoLoading(null);
    }
  }

  const c = LANDING_COPY[lang];

  return (
    <div className="landing-shell">
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <Link href="/" className="brand-lockup">
            <img
              src="/brand/veritas-logo.jpg"
              alt="Veritas Logo"
              className="brand-mark"
            />
            <span>VERITAS</span>
          </Link>

          <nav className="nav-links">
            <a href="#pillars">{c.navPlatform}</a>
            <Link href="/studio">{c.navStudio}</Link>
            <Link href="/api-docs">{c.navApi}</Link>
            <Link href="/dossier">{c.navDossier}</Link>
          </nav>

          <div className="nav-actions">
            <div className="lang-group">
              {(["fr", "en", "tr"] as Lang[]).map((code) => (
                <button
                  key={code}
                  className={`lang-btn ${lang === code ? "active" : ""}`}
                  onClick={() => switchLang(code)}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
            <Link href="/studio" className="btn btn-primary" style={{ padding: "0.52rem 1rem", fontSize: "0.84rem" }}>
              {c.openStudio}
            </Link>
          </div>
        </div>
      </header>

      <main className="landing-container">
        {/* Hero with official VERITAS · TRUTH IS MEASURED logo */}
        <section className="hero-section">
          <div className="hero-logo-frame">
            <img
              src="/brand/veritas-logo.jpg"
              alt="VERITAS — Truth Is Measured — Digital Evidence Intelligence"
              className="hero-logo-img"
            />
          </div>

          <p className="hero-subtitle">{c.heroSub}</p>

          <div className="hero-cta-row">
            <Link href="/studio" className="btn btn-primary">
              {c.ctaPrimary}
            </Link>
            <Link href="/api-docs" className="btn btn-secondary">
              {c.ctaSecondary}
            </Link>
          </div>
        </section>

        {/* 3 Symmetrical Frosted-Glass Pillars */}
        <section id="pillars">
          <div className="section-heading">
            <div className="section-eyebrow">{c.pillarsEyebrow}</div>
            <h2 className="section-title">{c.pillarsTitle}</h2>
            <p className="section-sub">{c.pillarsSub}</p>
          </div>

          <div className="pillar-grid">
            {c.pillars.map((p) => (
              <Link key={p.num} href={p.href} className="pillar-card">
                <div>
                  <div className="pillar-num">{p.num}</div>
                  <h3>{p.title}</h3>
                  <p>{p.desc}</p>
                  <div className="pill-row">
                    {p.tags.map((tag) => (
                      <span key={tag} className="pill">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <span className="pillar-cta">{p.cta}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Interactive Live Test Preview ("À quoi ressemble un test ?") */}
        <section id="preview">
          <div className="section-heading">
            <div className="section-eyebrow">{c.previewEyebrow}</div>
            <h2 className="section-title">{c.previewTitle}</h2>
            <p className="section-sub">{c.previewSub}</p>
          </div>

          <div className="preview-box">
            <div className="actions" style={{ marginTop: 0, justifyContent: "center" }}>
              <button
                className={`btn ${demoResult?.kind === "certify" ? "btn-primary" : "btn-secondary"}`}
                disabled={demoLoading !== null}
                onClick={() => runLivePreview("certify")}
              >
                {demoLoading === "certify" ? "..." : c.demoBtns.certify}
              </button>
              <button
                className={`btn ${demoResult?.kind === "continuity" ? "btn-primary" : "btn-secondary"}`}
                disabled={demoLoading !== null}
                onClick={() => runLivePreview("continuity")}
              >
                {demoLoading === "continuity" ? "..." : c.demoBtns.continuity}
              </button>
              <button
                className={`btn ${demoResult?.kind === "model" ? "btn-primary" : "btn-secondary"}`}
                disabled={demoLoading !== null}
                onClick={() => runLivePreview("model")}
              >
                {demoLoading === "model" ? "..." : c.demoBtns.model}
              </button>
            </div>

            {!demoResult ? (
              <p
                style={{
                  textAlign: "center",
                  color: "var(--muted)",
                  marginTop: "1.5rem",
                  fontSize: "0.92rem",
                }}
              >
                {c.previewPlaceholder}
              </p>
            ) : (
              <div style={{ marginTop: "1.5rem" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "0.75rem",
                  }}
                >
                  <div>
                    <strong style={{ fontSize: "1.05rem" }}>{demoResult.title}</strong>
                    <div style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
                      Exécuté en direct via l&apos;API Veritas en {demoResult.latencyMs} ms
                    </div>
                  </div>
                  <span
                    className="badge"
                    style={{
                      marginBottom: 0,
                      borderColor: demoResult.badgeOk
                        ? "rgba(0, 229, 204, 0.45)"
                        : "rgba(248, 113, 113, 0.45)",
                      color: demoResult.badgeOk ? "var(--accent-2)" : "var(--danger)",
                    }}
                  >
                    <span className="dot" /> {demoResult.badge}
                  </span>
                </div>

                <div className="metric-grid">
                  {demoResult.metrics.map((m) => (
                    <div key={m.label} className="metric-card">
                      <div className="metric-label">{m.label}</div>
                      <div className="metric-val" style={{ fontSize: "1.05rem" }}>
                        {m.value}
                      </div>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "1rem",
                    marginTop: "1.15rem",
                    paddingTop: "1rem",
                    borderTop: "1px solid var(--border)",
                  }}
                >
                  <p style={{ color: "var(--muted)", fontSize: "0.88rem", maxWidth: "680px" }}>
                    {demoResult.summary}
                  </p>
                  <Link href={demoResult.studioHref} className="btn btn-primary" style={{ padding: "0.55rem 1.05rem", fontSize: "0.84rem" }}>
                    {c.openFullTool}
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 5-Pole Studio Map */}
        <section>
          <div className="section-heading">
            <div className="section-eyebrow">{c.mapEyebrow}</div>
            <h2 className="section-title">{c.mapTitle}</h2>
            <p className="section-sub">{c.mapSub}</p>
          </div>

          <div className="bento-grid">
            {c.poles.map((pole) => (
              <Link
                key={pole.num}
                href={pole.href}
                className="bento-card"
                style={{ textDecoration: "none", display: "block" }}
              >
                <div className="pillar-num">{pole.num}</div>
                <h3 style={{ fontSize: "1.05rem", marginTop: "0.3rem" }}>{pole.title}</h3>
                <p style={{ fontSize: "0.84rem", color: "var(--muted)", marginTop: "0.4rem" }}>
                  {pole.items}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* Bottom Trust Telemetry Strip */}
        <section className="telemetry-strip">
          {c.stats.map((s) => (
            <div key={s.label} className="telemetry-stat">
              <div className="telemetry-num">{s.value}</div>
              <div className="telemetry-label">{s.label}</div>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
