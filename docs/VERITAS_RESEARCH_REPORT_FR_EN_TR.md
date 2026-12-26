# VERITAS — Carnet de Recherche & Rapport Technique (FR / EN / TR)

**Auteure / Author / Yazar :** INAKOD — Étudiante chercheuse en Intelligence Artificielle  
**Période :** Sprint intensif de recherche et d’ingénierie (7 jours)  
**Démo :** https://veritas-nine-theta.vercel.app  
**Code & CI :** https://github.com/INAKOD/veritas

![Carte Mentale VERITAS](./assets/veritas-mindmap.jpg)
![Architecture VERITAS](./assets/veritas-architecture.jpg)
![Feuille de Route VERITAS](./assets/veritas-roadmap-7days.jpg)

---

## PARTIE I — FRANÇAIS

### Démarche personnelle
J’ai conçu **Veritas** pendant un sprint intensif d’une semaine pour répondre à une question précise : comment prouver de façon transparente qu’un document, une image ou un projet a été modifié ou produit par une IA sans se reposer sur une boîte noire ? J’ai donc combiné la **preuve cryptographique** (SHA-256, Arbre de Merkle, Ed25519, QR Code) avec la **forensique mathématique** (FFT 2D, ELA/SRM, Loi de Benford, Entropie de Shannon, Burstiness, dHash, métadonnées binaires PDF/PNG/C2PA) et un **méta-classifieur L2 entraîné** sur 160 échantillons équilibrés.

### 5 difficultés rencontrées et résolues en 2 tentatives
1. **FFT 2D Moiré (Jour 3)** : à ma 1ʳᵉ tentative, 4 tests ont échoué car les bords rectangulaires d’une feuille papier déclenchaient de faux pics Moiré. À la 2ᵉ tentative, j’ai restreint la détection aux moyennes/hautes fréquences (`normR >= 0.25`) et éliminé les faux positifs.
2. **ELA Heatmap (Jour 2)** : sur zones lisses ($\sigma_r \approx 0$), les Z-scores étaient instables. À la 2ᵉ tentative, l’ajout d’un seuil plancher de bruit a stabilisé la carte de chaleur.
3. **Loi de Benford (Jour 2)** : les textes courts (< 20 nombres) déclenchaient de fausses alertes. À la 2ᵉ tentative, le garde-fou `sufficientSample` ($N \ge 20$) a corrigé le problème.
4. **Méta-Modèle L2 (Jours 4–5)** : sur 32 échantillons bruts, le F1 plafonnait vers 84 %. À la 2ᵉ tentative, l’augmentation déterministe à 160 échantillons + régularisation L2 a permis d’atteindre **F1 >= 95 %** et **ROC-AUC >= 98 %**.
5. **Déploiement Vercel (Jour 3)** : échec initial `STATIC_BUILD_NO_OUT_DIR` lié à l’ancien preset statique ; résolu à la 2ᵉ tentative en passant le projet en `framework: "nextjs"` avec CI GitHub Actions.

**Bilan des tests :** 200 tests de non-régression répartis en 13 suites Vitest couvrant cryptographie, forensique, vision live, ML, attaques adversariales et les 16 endpoints API.

---

## PART II — ENGLISH

### Research Approach
Over an intensive 7-day research and engineering sprint, I built **Veritas** to combine **a priori cryptographic proofs** (SHA-256, Merkle Trees, Ed25519, QR Codes) with **a posteriori mathematical forensics** (2D FFT, ELA/SRM heatmaps, Benford's Law, Shannon Entropy, Burstiness, dHash, Binary PDF/PNG/C2PA metadata, Claim NLI, Provenance Diff) and a **trained L2 Meta-Classifier** (160 balanced samples, F1 >= 95%, ROC-AUC >= 98%).

### 5 Challenges Resolved on the 2nd Attempt
1. **2D FFT Moiré (Day 3):** Attempt 1 failed 4 tests due to low-frequency harmonics from paper borders; Attempt 2 restricted detection to mid/high frequencies (`normR >= 0.25`).
2. **ELA Heatmap (Day 2):** Attempt 1 produced unstable Z-scores on flat regions; Attempt 2 added noise-floor guards and `[0, 1]` normalization.
3. **Benford's Law (Day 2):** Attempt 1 triggered false alerts on short texts; Attempt 2 added the `sufficientSample` ($N \ge 20$) guard.
4. **L2 Meta-Model (Days 4–5):** Attempt 1 plateaued around ~84% F1 on 32 raw samples; Attempt 2 introduced deterministic augmentation (`32 -> 160` samples) + L2 regularization.
5. **Vercel Deployment (Day 3):** Attempt 1 hit `STATIC_BUILD_NO_OUT_DIR`; Attempt 2 switched the project to `framework: "nextjs"` and added GitHub Actions CI.

**Test Protocol:** 200 regression tests across 13 suites covering all 4 engines and 16 REST API endpoints.

---

## BÖLÜM III — TÜRKÇE

### Araştırma Yaklaşımı
Bir haftalık yoğun bir araştırma ve mühendislik sürecinde geliştirdiğim **Veritas**, **kriptografik kanıtları** (SHA-256, Merkle Ağacı, Ed25519, QR Kodu) **matematiksel adli bilişim** (2B FFT, ELA/SRM ısı haritası, Benford Yasası, Shannon Entropisi, Burstiness, dHash, PDF/PNG/C2PA metadata, Claim NLI, Provenance Diff) ve 160 dengeli örnekle eğitilmiş bir **L2 Meta-Sınıflandırıcı** (F1 >= %95, ROC-AUC >= %98) ile birleştirir.

### 2. Denemede Çözülen 5 Teknik Zorluk
1. **2B FFT Moiré (3. Gün):** 1. denemede kağıt kenarları yanlış alarm üretti; 2. denemede orta/yüksek frekans filtresi (`normR >= 0.25`) ile çözüldü.
2. **ELA Isı Haritası (2. Gün):** 1. denemede düz bölgelerde Z-skoru kararsızdı; 2. denemede minimum gürültü tabanı eklendi.
3. **Benford Yasası (2. Gün):** 1. denemede kısa metinlerde yanlış uyarı çıktı; 2. denemede `sufficientSample` ($N \ge 20$) koruması eklendi.
4. **L2 Meta-Model (4–5. Günler):** 1. denemede 32 örnekle ~%84 F1 alındı; 2. denemede 160 örneğe veri artırma + L2 düzenlileştirme ile F1 >= %95’e ulaşıldı.
5. **Vercel Dağıtımı (3. Gün):** 1. denemede `STATIC_BUILD_NO_OUT_DIR` hatası alındı; 2. denemede `framework: "nextjs"` ve GitHub Actions CI ile çözüldü.

**Test Protokolü:** 13 Vitest paketinde toplam 200 otomatik regresyon testi ve 16 REST API uç noktası.

---

*© 2026 INAKOD — All Rights Reserved.*
