"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Lang } from "@/core/i18n/translations";

const DOSSIER_COPY: Record<
  Lang,
  {
    badge: string;
    title: string;
    subtitle: string;
    printBtn: string;
    backBtn: string;
    sec1Title: string;
    sec1Body: string;
    sec2Title: string;
    pillars: string[];
    sec3Title: string;
    iterations: string[];
    sec4Title: string;
  }
> = {
  fr: {
    badge: "Dossier Officiel de Recherche & Présentation Jury — INAKOD",
    title: "VERITAS — Evidence Intelligence",
    subtitle:
      "Ne pas seulement détecter le faux, mais comprendre ce qui s'est passé. Plateforme trilingue de filiation numérique, forensique mathématique et certification cryptographique.",
    printBtn: "Imprimer / Enregistrer en PDF",
    backBtn: "Retour au Studio",
    sec1Title: "1. Problématique & Approche Scientifique",
    sec1Body:
      "Les détecteurs d'IA monolithiques souffrent de faux positifs élevés et d'un manque d'explicabilité. Veritas associe preuve cryptographique a priori (SHA-256, Arbre de Merkle, Ed25519) et forensique mathématique a posteriori (FFT 2D, ELA/SRM, Loi de Benford, Entropie/Burstiness, dHash, Métadonnées PDF/PNG/C2PA) dans une architecture modulaire de 20 endpoints OpenAPI 3.1 validée par 1 530 tests automatisés, 10 400 exécutions de stress et un apprentissage Closed-Loop (Hold-Out F1 100 %) en CI GitHub Actions.",
    sec2Title: "2. Les 7 Piliers d'Evidence Intelligence",
    pillars: [
      "Continuity Engine : reconstruction de filiation numérique sur 20 transformations réelles + 5 distracteurs (20/20 retrouvées, 0 % faux rapprochements, VERIFIED_LINK vs INFERRED_LINEAGE).",
      "AI DNA & Attribution 5 Modalités : Texte, Image/Face-Swap, Vidéo, Audio, Code — séparation probabiliste stricte + catégorie INDETERMINATE obligatoire + Enquêteur 9 Questions.",
      "Adversarial Lab : suite de 10 attaques adversariales exécutable en direct + Veritas Robustness Index.",
      "Reality Consistency Engine : détection de contradictions entre preuves (Spatial, Temporel/Météo, Audio-Visuel, Physique éclairage/ombres, Documentaire).",
      "Trusted Capture : chaînage cryptographique par segments vidéo + Carte d'Intégrité Temporelle (Valide, Modifié, Manquant, Inséré).",
      "Unknown Pattern Discovery : détection Out-of-Distribution (OOD) de signatures IA encore inconnues.",
      "Independent Dispute Protocol : contre-expertise indépendante à 3 moteurs avec transparence des désaccords.",
    ],
    sec3Title: "3. Journal Expérimental : 5 Blocages Résolus à la 2e Tentative",
    iterations: [
      "FFT 2D Moiré : 1re tentative avec faux positifs sur bords rectangulaires de feuille papier -> 2e tentative : filtrage strict sur moyennes/hautes fréquences (normR >= 0.25), 0 faux positif.",
      "ELA Heatmap : 1re tentative instable sur zones lisses -> 2e tentative : seuil plancher de bruit + normalisation [0, 1].",
      "Loi de Benford : 1re tentative avec alertes sur textes courts -> 2e tentative : garde-fou statistique N >= 20.",
      "Méta-Modèle L2 : 1re tentative limitée à ~84 % F1 sur 32 exemples -> 2e tentative : augmentation déterministe à 160 exemples + régularisation L2 (F1 >= 95 %, ROC-AUC >= 98 %).",
      "Déploiement Vercel : 1re tentative en erreur STATIC_BUILD_NO_OUT_DIR -> 2e tentative : passage en framework Next.js + CI GitHub Actions.",
    ],
    sec4Title: "4. Architecture Visuelle & Carte Mentale HD",
  },
  en: {
    badge: "Official AI Research & Jury Dossier — INAKOD",
    title: "VERITAS — Evidence Intelligence",
    subtitle:
      "Not just detecting what's fake. Understanding what happened. Trilingual digital lineage, mathematical forensics, and cryptographic provenance platform.",
    printBtn: "Print / Save as PDF",
    backBtn: "Back to Studio",
    sec1Title: "1. Research Problem & Scientific Approach",
    sec1Body:
      "Black-box AI detectors suffer from high false positives and weak explainability. Veritas combines a priori cryptographic proofs (SHA-256, Merkle Trees, Ed25519) with a posteriori mathematical forensics (2D FFT, ELA/SRM, Benford's Law, Entropy/Burstiness, dHash, Binary PDF/PNG/C2PA metadata) across 20 OpenAPI 3.1 endpoints verified by 1,530 automated tests, 10,400 stress executions, and Closed-Loop ML training (100% Hold-Out F1) on GitHub Actions CI.",
    sec2Title: "2. The 7 Pillars of Evidence Intelligence",
    pillars: [
      "Continuity Engine: Digital Content Lineage Reconstruction across 20 real transformations + 5 distractors (20/20 recovered, 0% false matches, VERIFIED_LINK vs INFERRED_LINEAGE).",
      "AI DNA & 5-Modality Attribution: Text, Image/Face-Swap, Video, Audio, Code — strict conditional probability separation + mandatory INDETERMINATE guard + 9-Question Investigator.",
      "Adversarial Lab: 10-attack live adversarial benchmark + Veritas Robustness Index.",
      "Reality Consistency Engine: Cross-evidence contradiction detection (Spatial, Temporal/Weather, Audio-Visual, Physical lighting/shadows, Documentary).",
      "Trusted Capture: Per-segment cryptographic hash-chain + Temporal Integrity Map (Valid, Modified, Missing, Inserted).",
      "Unknown Pattern Discovery: Out-of-Distribution (OOD) detection for unseen AI generator families.",
      "Independent Dispute Protocol: 3-engine independent re-verification that transparently surfaces disagreements.",
    ],
    sec3Title: "3. Experimental Lab Log: 5 Challenges Solved on the 2nd Attempt",
    iterations: [
      "2D FFT Moiré: Attempt 1 flagged paper borders as Moiré -> Attempt 2 restricted detection to mid/high frequencies (normR >= 0.25), eliminating false positives.",
      "ELA Heatmap: Attempt 1 unstable on flat regions -> Attempt 2 added noise-floor guard + [0, 1] normalization.",
      "Benford's Law: Attempt 1 flagged short texts -> Attempt 2 enforced N >= 20 statistical sample guard.",
      "L2 Meta-Model: Attempt 1 plateaued at ~84% F1 on 32 samples -> Attempt 2 added deterministic augmentation to 160 samples + L2 regularization (F1 >= 95%, ROC-AUC >= 98%).",
      "Vercel Deployment: Attempt 1 failed with STATIC_BUILD_NO_OUT_DIR -> Attempt 2 switched preset to Next.js + GitHub Actions CI.",
    ],
    sec4Title: "4. HD Visual Architecture & Mind Map",
  },
  tr: {
    badge: "Resmi Yapay Zeka Araştırma ve Jüri Dosyası — INAKOD",
    title: "VERITAS — Evidence Intelligence",
    subtitle:
      "Yalnızca sahteyi tespit etmek değil, ne olduğunu anlamak. Üç dilli dijital soy ağacı, matematiksel adli bilişim ve kriptografik kanıt platformu.",
    printBtn: "Yazdır / PDF Olarak Kaydet",
    backBtn: "Stüdyoya Dön",
    sec1Title: "1. Araştırma Problemi ve Bilimsel Yaklaşım",
    sec1Body:
      "Kara kutu yapay zeka tespit araçları yüksek yanlış pozitif oranlarına sahiptir. Veritas, önleyici kriptografik kanıtları (SHA-256, Merkle Ağacı, Ed25519) geriye dönük matematiksel adli bilişimle (2B FFT, ELA/SRM, Benford Yasası, Entropi/Burstiness, dHash, PDF/PNG/C2PA metadata) birleştirerek 20 OpenAPI 3.1 uç noktası, 1.530 otomatik test, 10.400 stres çalıştırması ve Closed-Loop öğrenme (%100 Hold-Out F1) sunar.",
    sec2Title: "2. Evidence Intelligence’ın 7 Sütunu",
    pillars: [
      "Continuity Engine: 20 gerçek dönüşüm + 5 dikkat dağıtıcı üzerinde dijital soy ağacı rekonstrüksiyonu (20/20 kurtarma, %0 yanlış eşleşme).",
      "AI DNA ve 5 Modlu Atıf: Metin, Görüntü/Face-Swap, Video, Ses, Kod — koşullu olasılık ayrımı + zorunlu INDETERMINATE koruması + 9 Soruluk Soruşturma.",
      "Adversarial Lab: Canlı 10 saldırılık çekişmeli benchmark + Veritas Robustness Index.",
      "Reality Consistency Engine: Çoklu kanıtlar arası çelişki tespiti (Mekansal, Zamansal/Hava, Ses-Görüntü, Fiziksel ışık/gölge, Belgesel).",
      "Trusted Capture: Video kayıt anında segment zinciri + Zamansal Bütünlük Haritası (Geçerli, Değiştirilmiş, Eksik, Eklenmiş).",
      "Unknown Pattern Discovery: Bilinmeyen yapay zeka imzaları için dağılım dışı (OOD) anomali keşfi.",
      "Independent Dispute Protocol: Anlaşmazlıkları şeffafça gösteren 3 bağımsız motorlu karşı-uzmanlık.",
    ],
    sec3Title: "3. Deney Günlüğü: 2. Denemede Çözülen 5 Teknik Sorun",
    iterations: [
      "2B FFT Moiré: 1. denemede kağıt kenarları yanlış alarm verdi -> 2. denemede orta/yüksek frekans filtresi (normR >= 0.25) ile sıfırlandı.",
      "ELA Isı Haritası: 1. denemede düz bölgeler kararsızdı -> 2. denemede minimum gürültü tabanı eklendi.",
      "Benford Yasası: 1. denemede kısa metinlerde yanlış uyarı çıktı -> 2. denemede N >= 20 koruması eklendi.",
      "L2 Meta-Model: 1. denemede 32 örnekle ~%84 F1 -> 2. denemede 160 örneğe veri artırma + L2 düzenlileştirme (F1 >= %95, ROC-AUC >= %98).",
      "Vercel Dağıtımı: 1. denemede STATIC_BUILD_NO_OUT_DIR hatası -> 2. denemede Next.js ayarı + GitHub Actions CI.",
    ],
    sec4Title: "4. Yüksek Çözünürlüklü Mimari ve Zihin Haritası",
  },
};

export default function DossierPage() {
  const [lang, setLang] = useState<Lang>("fr");
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("veritas_lang") as Lang | null;
      if (saved === "fr" || saved === "en" || saved === "tr") setLang(saved);
    } catch {}
  }, []);
  function changeLang(next: Lang) {
    setLang(next);
    try {
      window.localStorage.setItem("veritas_lang", next);
    } catch {}
  }
  const c = DOSSIER_COPY[lang];

  return (
    <div className="wrap">
      <header className="header">
        <div>
          <Link href="/" className="brand-lockup no-print" style={{ marginBottom: "0.75rem" }}>
            <img src="/brand/veritas-logo.jpg" alt="Veritas Logo" className="brand-mark" />
            <span>VERITAS</span>
          </Link>
          <div className="badge">
            <span className="dot" /> {c.badge}
          </div>
          <h1 className="title">{c.title}</h1>
          <p className="subtitle">{c.subtitle}</p>
        </div>
        <div className="actions no-print">
          {(["fr", "en", "tr"] as Lang[]).map((code) => (
            <button
              key={code}
              className={`tab ${lang === code ? "active" : ""}`}
              style={{ padding: "0.4rem 0.8rem" }}
              onClick={() => changeLang(code)}
            >
              {code.toUpperCase()}
            </button>
          ))}
          <button className="btn btn-primary" onClick={() => window.print()}>
            {c.printBtn}
          </button>
          <Link href="/studio" className="btn btn-secondary">
            &larr; {c.backBtn}
          </Link>
        </div>
      </header>

      <div style={{ display: "grid", gap: "1.25rem" }}>
        <section className="panel">
          <h2>{c.sec1Title}</h2>
          <p style={{ color: "#cbd5e1", marginTop: "0.5rem" }}>{c.sec1Body}</p>
        </section>

        <section className="panel">
          <h2>{c.sec2Title}</h2>
          <ul className="check-list" style={{ marginTop: "0.75rem" }}>
            {c.pillars.map((p, i) => (
              <li key={i}>• {p}</li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <h2>{c.sec3Title}</h2>
          <ul className="check-list" style={{ marginTop: "0.75rem" }}>
            {c.iterations.map((it, i) => (
              <li key={i}>• {it}</li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <h2>{c.sec4Title}</h2>
          <div className="grid-2" style={{ marginTop: "0.75rem" }}>
            <img
              src="/visuals/veritas-mindmap.jpg"
              alt="Veritas Mind Map"
              style={{ width: "100%", borderRadius: "12px", border: "1px solid var(--border)" }}
            />
            <img
              src="/visuals/veritas-architecture.jpg"
              alt="Veritas Architecture"
              style={{ width: "100%", borderRadius: "12px", border: "1px solid var(--border)" }}
            />
          </div>
          <img
            src="/visuals/veritas-roadmap-7days.jpg"
            alt="Veritas 7-Day Roadmap"
            style={{ width: "100%", marginTop: "1rem", borderRadius: "12px", border: "1px solid var(--border)" }}
          />
        </section>
      </div>
    </div>
  );
}
