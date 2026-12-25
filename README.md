# VERITAS — AI Provenance, Forensics & Certification Engine (v5.0 Final)

[![Démo Live Vercel](https://img.shields.io/badge/Tester_Veritas_Live-veritas--nine--theta.vercel.app-10b981?style=for-the-badge&logo=vercel&logoColor=white)](https://veritas-nine-theta.vercel.app)
[![Veritas CI](https://github.com/INAKOD/veritas/actions/workflows/ci.yml/badge.svg)](https://github.com/INAKOD/veritas/actions/workflows/ci.yml)
![Tests](https://img.shields.io/badge/Tests_Automatis%C3%A9s-200%2F200_PASS-0ea5e9?style=for-the-badge)
![OpenAPI](https://img.shields.io/badge/OpenAPI_3.1-16_Endpoints-818cf8?style=for-the-badge)
![License](https://img.shields.io/badge/License-All_Rights_Reserved-ef4444?style=for-the-badge)

**Veritas** est une plateforme complète d'intelligence artificielle, de forensique mathématique, de vision anti-spoofing + OCR et de certification cryptographique permettant de **vérifier, prouver et certifier** l'authenticité des documents, contenus et projets numériques.

- **Démo interactive en ligne (8 onglets + Galerie HD)** : https://veritas-nine-theta.vercel.app
- **Spécification OpenAPI 3.1 (16 endpoints)** : https://veritas-nine-theta.vercel.app/api/v1/openapi.json
- **Modèle IA Pré-Entraîné Live** : https://veritas-nine-theta.vercel.app/api/v1/training/model
- **Étude complète, Carte Mentale & Architecture Visuelle** : [docs/ETUDE_ET_MINDMAP.md](./docs/ETUDE_ET_MINDMAP.md)

![Carte Mentale VERITAS](./docs/assets/veritas-mindmap.jpg)

---

## Architecture & Modules Implémentés (v3.5)

1. **Moteur Cryptographique (`src/core/crypto/`)** : SHA-256 déterministe, JSON canonique, **Arbre de Merkle** avec preuves d'inclusion, signatures asymétriques **Ed25519**, certificats `veritas-cert-v1` (statut IA), export `.veritas.json` et **QR Code SVG vérifiable**.
2. **Moteur Mathématique & Forensique (`src/core/forensics/`)** : **FFT 2D (Cooley-Tukey)**, **Error Level Analysis / SRM Heatmap**, **Loi de Benford** ($\chi^2$, MAD, KL-Divergence), **Entropie de Shannon / Burstiness**, **dHash 64-bit + Hamming**, **Audit Métadonnées Binaires** (`PDF %%EOF`, `PNG`, `JPEG`, `WebP`, `C2PA`, traces Photoshop/ComfyUI/Midjourney/SD) et **Veritas Trust Score (0–100)**.
3. **Moteur Vision, Caméra Live & OCR (`src/core/vision/`)** : Netteté par variance du Laplacien, détection de reflets spéculaires d'écran, cadrage **Sobel 2D**, **anti-spoofing Moiré temps réel** et **OCR navigateur (`tesseract.js`)**.
4. **Cerveau IA, MLOps & Orchestrateur (`src/core/ml/`)** : **Méta-Modèle Veritas entraînable** (régression logistique L2 + F1/ROC-AUC/Matrice de Confusion), **Datasets & Augmentation**, **Vérificateur Factuel (Claim NLI)**, **Benchmark Adversarial Live** et **Orchestrateur Master Full-Audit**.

## API REST Complète — 16 Endpoints (`/api/v1/*`)

| Endpoint | Méthode | Rôle |
| :--- | :---: | :--- |
| `/api/v1/health` | `GET` | État du moteur, version et modules actifs |
| `/api/v1/openapi.json` | `GET` | Spécification OpenAPI 3.1 complète |
| `/api/v1/certify/sign` | `POST` | Scelle un document/contenu (Ed25519 + Merkle + QR Code) |
| `/api/v1/certify/verify` | `POST` | Vérifie signature, empreinte et intégrité au bit près |
| `/api/v1/certify/project` | `POST` | Scelle un projet multi-fichiers avec preuves Merkle par fichier |
| `/api/v1/analyze/text` | `POST` | Entropie, Burstiness, détection statistique IA & Benford |
| `/api/v1/analyze/forensics` | `POST` | FFT 2D, ELA Heatmap, dHash & Loi de Benford |
| `/api/v1/analyze/metadata` | `POST` | Audit binaire (magic bytes, PDF `%%EOF`, traces IA, C2PA) |
| `/api/v1/analyze/diff` | `POST` | Diff de provenance, chiffres altérés & détection réécriture IA |
| `/api/v1/analyze/live-frame` | `POST` | Scan caméra live & anti-spoofing (papier vs écran) |
| `/api/v1/analyze/claim` | `POST` | Vérification factuelle d'une affirmation face à des sources |
| `/api/v1/analyze/full-audit` | `POST` | **Master Orchestrator** : exécute tous les moteurs + Méta-Modèle + certificat signé |
| `/api/v1/datasets` | `GET / POST` | Gestion, ingestion et augmentation du dataset d'entraînement |
| `/api/v1/training/train` | `POST` | Entraîne le Méta-Modèle Veritas et le promeut en production |
| `/api/v1/training/model` | `GET` | Inspecte le Méta-Modèle pré-entraîné actif (poids, F1, ROC-AUC) |
| `/api/v1/benchmark/run` | `GET / POST` | Exécute la suite de 10 attaques adversariales en direct |

## Lancer en local & Exécuter les 200 tests

```bash
npm install
npm test        # 200 tests automatisés (13 suites : Crypto, Maths, Vision, ML, Adversarial, API)
npm run build   # Build de production Next.js
npm run dev     # http://localhost:3000
```

## Propriété Intellectuelle

© 2026 **INAKOD** — *All Rights Reserved* (voir [LICENSE](./LICENSE)).
