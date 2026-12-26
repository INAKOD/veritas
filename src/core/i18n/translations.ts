export type Lang = "fr" | "en" | "tr";

export interface UiDictionary {
  badge: string;
  title: string;
  subtitle: string;
  tabs: {
    certify: string;
    text: string;
    pixels: string;
    camera: string;
    ml: string;
    project: string;
    metadata: string;
    master: string;
    attribution: string;
    continuity: string;
    evidence: string;
    capture: string;
  };
  actions: {
    sign: string;
    signing: string;
    verify: string;
    verifying: string;
    tamper: string;
    exportCert: string;
    analyzeMath: string;
    analyzing: string;
    startCam: string;
    stopCam: string;
    captureCam: string;
    trainModel: string;
    runBenchmark: string;
    verifyClaim: string;
    runContinuity: string;
    runEvidenceOk: string;
    runEvidenceConflict: string;
    runCaptureIntact: string;
    runCaptureTampered: string;
  };
  headings: {
    certifyLeft: string;
    certifyRight: string;
    textLeft: string;
    textRight: string;
    pixelsLeft: string;
    pixelsRight: string;
    cameraLeft: string;
    cameraRight: string;
    mlLeft: string;
    mlRight: string;
    projectLeft: string;
    projectRight: string;
    metadataLeft: string;
    metadataRight: string;
    masterLeft: string;
    masterRight: string;
    attrLeft: string;
    attrRight: string;
    continuityTitle: string;
    evidenceTitle: string;
    evidenceDesc: string;
    captureTitle: string;
    captureDesc: string;
  };
}

export const TRANSLATIONS: Record<Lang, UiDictionary> = {
  fr: {
    badge:
      "Veritas v12.0 Final — Evidence Intelligence Trilingue (FR/EN/TR) · 20 APIs · 1 525 Tests",
    title: "VERITAS Evidence Intelligence",
    subtitle:
      "Ne pas seulement détecter le faux, mais comprendre ce qui s'est passé : filiation numérique (Continuity Engine), attribution IA 5 modalités, Reality Gap, Unknown OOD, Dispute Protocol et certification Ed25519.",
    tabs: {
      certify: "1. Certification Crypto",
      text: "2. Texte & Benford",
      pixels: "3. Pixels, ELA & OCR",
      camera: "4. Caméra Anti-Spoof",
      ml: "5. IA Training & NLI",
      project: "6. Projet Merkle",
      metadata: "7. Métadonnées & API",
      master: "8. Master Audit & Map",
      attribution: "9. Attribution & 9Q",
      continuity: "10. Continuity (20T)",
      evidence: "11. Reality Gap & Dispute",
      capture: "12. Trusted Capture",
    },
    actions: {
      sign: "Sceller & Générer Certificat",
      signing: "Signature...",
      verify: "Vérifier l'authenticité",
      verifying: "Vérification...",
      tamper: "Simuler une falsification",
      exportCert: "Exporter .veritas.json",
      analyzeMath: "Lancer l'analyse mathématique",
      analyzing: "Analyse en cours...",
      startCam: "Activer la Caméra",
      stopCam: "Couper la Caméra",
      captureCam: "Capturer & Analyser",
      trainModel: "Lancer l'Entraînement (/api/v1/training/train)",
      runBenchmark: "Exécuter le Benchmark Adversarial (10 Attaques)",
      verifyClaim: "Vérifier l'affirmation",
      runContinuity: "Lancer l'Expérience 20 Transformations + 5 Distracteurs",
      runEvidenceOk: "Tester : Preuves Cohérentes",
      runEvidenceConflict: "Tester : Contradictions Reality Gap + OOD Inconnu",
      runCaptureIntact: "Simuler : Vidéo Intacte (4/4 Segments)",
      runCaptureTampered: "Simuler : Segment 3 Modifié + Segment 4 Supprimé",
    },
    headings: {
      certifyLeft: "Certifier un Document / Contenu",
      certifyRight: "Certificat Veritas & Vérification Live",
      textLeft: "Laboratoire Forensique Texte & Chiffres",
      textRight: "Résultats Statistiques & Loi de Benford",
      pixelsLeft: "Laboratoire Pixels : FFT 2D, ELA, dHash & OCR",
      pixelsRight: "Heatmap Forensique & Spectre FFT 2D",
      cameraLeft: "Veritas Live Cam — Scan Document Physique",
      cameraRight: "Diagnostic Optique & Anti-Spoofing",
      mlLeft: "Entraîner le Méta-Modèle Veritas (API MLOps)",
      mlRight: "Vérification Factuelle (Claim NLI)",
      projectLeft: "Audit & Scellement de Projet Multi-Fichiers",
      projectRight: "Manifeste Merkle & Preuves par Fichier",
      metadataLeft: "Audit Forensique des Métadonnées Binaires",
      metadataRight: "Rapport d'Inspection Binaire",
      masterLeft: "Master Audit Complet (Tous les Moteurs en 1 Clic)",
      masterRight: "Diff de Provenance & Détection de Réécriture IA",
      attrLeft: "Attribution Multimodale & Deepfake Forensics",
      attrRight: "Rapport d'Enquête — Les 9 Questions Forensiques",
      continuityTitle:
        "Veritas Continuity Engine — Reconstruction de Filiation (20 Transformations + 5 Distracteurs)",
      evidenceTitle:
        "Veritas Evidence Intelligence — Reality Gap, Unknown OOD & Dispute Protocol",
      evidenceDesc:
        "Confronte plusieurs preuves (cohérence spatiale, temporelle, météo, éclairage/ombres), détecte les signatures IA inconnues (Out-of-Distribution) et exécute une contre-expertise indépendante à 3 moteurs.",
      captureTitle:
        "Veritas Trusted Capture — Carte d'Intégrité Temporelle par Segment",
      captureDesc:
        "Chaîne cryptographique SHA-256 + Ed25519 dès la capture vidéo : vérifie indépendamment chaque segment (Valide, Modifié, Manquant, Inséré) en distinguant attestation matérielle vs logicielle.",
    },
  },
  en: {
    badge:
      "Veritas v12.0 Final — Trilingual Evidence Intelligence (FR/EN/TR) · 20 APIs · 1,525 Tests",
    title: "VERITAS Evidence Intelligence",
    subtitle:
      "Not just detecting what's fake. Understanding what happened: Digital Content Lineage (Continuity Engine), 5-modality AI attribution, Reality Gap, Unknown OOD detection, Independent Dispute Protocol & Ed25519 certification.",
    tabs: {
      certify: "1. Crypto Certification",
      text: "2. Text & Benford",
      pixels: "3. Pixels, ELA & OCR",
      camera: "4. Live Anti-Spoof",
      ml: "5. AI Training & NLI",
      project: "6. Merkle Project",
      metadata: "7. Metadata & API",
      master: "8. Master Audit & Map",
      attribution: "9. Attribution & 9Q",
      continuity: "10. Continuity (20T)",
      evidence: "11. Reality Gap & Dispute",
      capture: "12. Trusted Capture",
    },
    actions: {
      sign: "Seal & Generate Certificate",
      signing: "Signing...",
      verify: "Verify Authenticity",
      verifying: "Verifying...",
      tamper: "Simulate Tampering",
      exportCert: "Export .veritas.json",
      analyzeMath: "Run Mathematical Forensics",
      analyzing: "Analyzing...",
      startCam: "Enable Camera",
      stopCam: "Stop Camera",
      captureCam: "Capture & Analyze",
      trainModel: "Train Meta-Model (/api/v1/training/train)",
      runBenchmark: "Run Adversarial Benchmark (10 Attacks)",
      verifyClaim: "Verify Claim",
      runContinuity: "Run 20-Transformation + 5-Distractor Experiment",
      runEvidenceOk: "Test: Consistent Evidence",
      runEvidenceConflict: "Test: Reality Gap Contradictions + Unknown OOD",
      runCaptureIntact: "Simulate: Intact Video (4/4 Segments)",
      runCaptureTampered: "Simulate: Segment 3 Modified + Segment 4 Missing",
    },
    headings: {
      certifyLeft: "Certify a Document / Content",
      certifyRight: "Veritas Certificate & Live Verification",
      textLeft: "Text & Numerical Forensics Lab",
      textRight: "Statistical Results & Benford's Law",
      pixelsLeft: "Pixel Lab: 2D FFT, ELA, dHash & OCR",
      pixelsRight: "Forensic Heatmap & 2D FFT Spectrum",
      cameraLeft: "Veritas Live Cam — Physical Document Scan",
      cameraRight: "Optical Quality & Anti-Spoofing Diagnosis",
      mlLeft: "Train Veritas Meta-Model (MLOps API)",
      mlRight: "Factual Verification (Claim NLI)",
      projectLeft: "Multi-File Project Audit & Merkle Sealing",
      projectRight: "Merkle Manifest & Per-File Inclusion Proofs",
      metadataLeft: "Binary Metadata Forensics Audit",
      metadataRight: "Binary Inspection Report",
      masterLeft: "One-Click Master Full Audit (All Engines)",
      masterRight: "Provenance Diff & AI Rewrite Detection",
      attrLeft: "Multimodal Attribution & Deepfake Forensics",
      attrRight: "Investigation Report — 9 Forensic Questions",
      continuityTitle:
        "Veritas Continuity Engine — Digital Content Lineage (20 Transformations + 5 Distractors)",
      evidenceTitle:
        "Veritas Evidence Intelligence — Reality Gap, Unknown OOD & Dispute Protocol",
      evidenceDesc:
        "Cross-checks multiple evidence items (spatial, temporal, weather, lighting/shadow consistency), discovers unseen Out-of-Distribution AI patterns, and runs a 3-engine independent re-verification.",
      captureTitle:
        "Veritas Trusted Capture — Per-Segment Temporal Integrity Map",
      captureDesc:
        "SHA-256 + Ed25519 segment hash-chain created at capture time: verifies every video segment independently (Valid, Modified, Missing, Inserted) while distinguishing hardware vs software attestation.",
    },
  },
  tr: {
    badge:
      "Veritas v12.0 Final — Üç Dilli Evidence Intelligence (FR/EN/TR) · 20 API · 1.525 Test",
    title: "VERITAS Evidence Intelligence",
    subtitle:
      "Yalnızca sahteyi tespit etmek değil, ne olduğunu anlamak: Dijital İçerik Soy Ağacı (Continuity Engine), 5 modlu yapay zeka atfı, Reality Gap, Bilinmeyen OOD tespiti, Bağımsız İtiraz Protokolü ve Ed25519 sertifikasyonu.",
    tabs: {
      certify: "1. Kripto Sertifika",
      text: "2. Metin ve Benford",
      pixels: "3. Piksel, ELA ve OCR",
      camera: "4. Canlı Anti-Spoof",
      ml: "5. YZ Eğitim ve NLI",
      project: "6. Merkle Projesi",
      metadata: "7. Metadata ve API",
      master: "8. Tam Denetim ve Harita",
      attribution: "9. YZ Atfı ve 9 Soru",
      continuity: "10. Continuity (20D)",
      evidence: "11. Reality Gap ve İtiraz",
      capture: "12. Güvenli Yakalama",
    },
    actions: {
      sign: "Mühürle ve Sertifika Üret",
      signing: "İmzalanıyor...",
      verify: "Özgünlüğü Doğrula",
      verifying: "Doğrulanıyor...",
      tamper: "Sahtecilik Simüle Et",
      exportCert: ".veritas.json Dışa Aktar",
      analyzeMath: "Matematiksel Analizi Başlat",
      analyzing: "Analiz ediliyor...",
      startCam: "Kamerayı Aç",
      stopCam: "Kamerayı Kapat",
      captureCam: "Yakala ve Analiz Et",
      trainModel: "Meta-Modeli Eğit (/api/v1/training/train)",
      runBenchmark: "Çekişmeli Stres Testini Çalıştır (10 Saldırı)",
      verifyClaim: "İddiayı Doğrula",
      runContinuity: "20 Dönüşüm + 5 Dikkat Dağıtıcı Deneyini Başlat",
      runEvidenceOk: "Test: Tutarlı Kanıtlar",
      runEvidenceConflict: "Test: Reality Gap Çelişkileri + Bilinmeyen OOD",
      runCaptureIntact: "Simüle Et: Bozulmamış Video (4/4 Segment)",
      runCaptureTampered: "Simüle Et: 3. Segment Değiştirildi + 4. Eksik",
    },
    headings: {
      certifyLeft: "Belge / İçerik Sertifikala",
      certifyRight: "Veritas Sertifikası ve Canlı Doğrulama",
      textLeft: "Metin ve Sayısal Adli Bilişim Laboratuvarı",
      textRight: "İstatistiksel Sonuçlar ve Benford Yasası",
      pixelsLeft: "Piksel Laboratuvarı: 2B FFT, ELA, dHash ve OCR",
      pixelsRight: "Adli Bilişim Isı Haritası ve 2B FFT Spektrumu",
      cameraLeft: "Veritas Canlı Kamera — Fiziksel Belge Tarama",
      cameraRight: "Optik Kalite ve Anti-Spoofing Teşhisi",
      mlLeft: "Veritas Meta-Model Eğitimi (MLOps API)",
      mlRight: "Olgusal Doğrulama (Claim NLI)",
      projectLeft: "Çoklu Dosya Proje Denetimi ve Merkle Mühürleme",
      projectRight: "Merkle Manifestosu ve Dosya Kanıtları",
      metadataLeft: "İkili Metadata Adli Bilişim Denetimi",
      metadataRight: "İkili İnceleme Raporu",
      masterLeft: "Tek Tıkla Tam Denetim (Tüm Motorlar)",
      masterRight: "Köken Farkı (Diff) ve YZ Yeniden Yazım Tespiti",
      attrLeft: "Çoklu Modlu YZ Atfı ve Deepfake Adli Bilişimi",
      attrRight: "Soruşturma Raporu — 9 Adli Bilişim Sorusu",
      continuityTitle:
        "Veritas Continuity Engine — Dijital Soy Ağacı (20 Dönüşüm + 5 Dikkat Dağıtıcı)",
      evidenceTitle:
        "Veritas Evidence Intelligence — Reality Gap, Bilinmeyen OOD ve İtiraz Protokolü",
      evidenceDesc:
        "Birden fazla kanıtı (mekansal, zamansal, hava durumu, ışık/gölge tutarlılığı) karşılaştırır, bilinmeyen yapay zeka kalıplarını (OOD) keşfeder ve 3 bağımsız motorla karşı-uzmanlık yürütür.",
      captureTitle:
        "Veritas Trusted Capture — Segment Bazlı Zamansal Bütünlük Haritası",
      captureDesc:
        "Kayıt anında oluşturulan SHA-256 + Ed25519 segment zinciri: her video segmentini bağımsız olarak doğrular (Geçerli, Değiştirilmiş, Eksik, Eklenmiş) ve donanım/yazılım onayını ayırır.",
    },
  },
};
