# VERITAS — AI Provenance, Forensics & Certification Engine (v1.0)

[![Démo Live Vercel](https://img.shields.io/badge/Tester_Veritas_Live-veritas--nine--theta.vercel.app-10b981?style=for-the-badge&logo=vercel&logoColor=white)](https://veritas-nine-theta.vercel.app)
![Tests](https://img.shields.io/badge/Tests_Automatis%C3%A9s-105%2F105_PASS-0ea5e9?style=for-the-badge)
![License](https://img.shields.io/badge/License-All_Rights_Reserved-ef4444?style=for-the-badge)

**Veritas** est une plateforme complète d'intelligence artificielle, de forensique mathématique, de vision anti-spoofing et de certification cryptographique permettant de **vérifier, prouver et certifier** l'authenticité des documents, contenus et projets numériques.

- **Démo interactive en ligne** : https://veritas-nine-theta.vercel.app
- **Étude complète, Carte Mentale & Architecture Visuelle** : [docs/ETUDE_ET_MINDMAP.md](./docs/ETUDE_ET_MINDMAP.md)

![Carte Mentale VERITAS](./docs/assets/veritas-mindmap.jpg)

---

## Architecture & Modules Implémentés (v1.0)

1. **Moteur Cryptographique (`src/core/crypto/`)** : SHA-256 déterministe, JSON canonique, **Arbre de Merkle** avec preuves d'inclusion, signatures asymétriques **Ed25519**, certificats `veritas-cert-v1` (statut IA) et **QR Code SVG vérifiable**.
2. **Moteur Mathématique & Forensique (`src/core/forensics/`)** : **FFT 2D (Cooley-Tukey)**, **Error Level Analysis / SRM Heatmap**, **Loi de Benford** ($\chi^2$, MAD, KL-Divergence), **Entropie de Shannon / Burstiness**, **dHash 64-bit + Hamming**, et **Veritas Trust Score (0–100)**.
3. **Moteur Vision & Caméra Live (`src/core/vision/`)** : Netteté par variance du Laplacien, détection de reflets spéculaires d'écran, cadrage **Sobel 2D** et **anti-spoofing Moiré temps réel**.
4. **Cerveau IA, Training & Benchmark (`src/core/ml/`)** : **Méta-Modèle Veritas entraînable** (régression logistique L2 par descente de gradient + F1/ROC-AUC/Matrice de Confusion), **Vérificateur Factuel (Claim NLI)** et **Benchmark Adversarial Live**.

## API REST Complète (`/api/v1/*`)

| Endpoint | Méthode | Rôle |
| :--- | :---: | :--- |
| `/api/v1/health` | `GET` | État du moteur, version et modules actifs |
| `/api/v1/certify/sign` | `POST` | Scelle un document/projet (Ed25519 + Merkle + QR Code) |
| `/api/v1/certify/verify` | `POST` | Vérifie signature, empreinte et intégrité au bit près |
| `/api/v1/analyze/text` | `POST` | Entropie, Burstiness, détection statistique IA & Benford |
| `/api/v1/analyze/forensics` | `POST` | FFT 2D, ELA Heatmap, dHash & Loi de Benford |
| `/api/v1/analyze/live-frame` | `POST` | Scan caméra live & anti-spoofing (papier vs écran) |
| `/api/v1/analyze/claim` | `POST` | Vérification factuelle d'une affirmation face à des sources |
| `/api/v1/training/train` | `POST` | Entraîne le Méta-Modèle Veritas et retourne F1 / ROC-AUC |
| `/api/v1/benchmark/run` | `GET / POST` | Exécute la suite de 10 attaques adversariales en direct |

## Lancer en local & Exécuter les 105 tests

```bash
npm install
npm test        # 105 tests automatisés (Crypto, Maths, Vision, ML, Adversarial, API)
npm run build   # Build de production Next.js
npm run dev     # http://localhost:3000
```

## Propriété Intellectuelle

© 2026 **INAKOD** — *All Rights Reserved* (voir [LICENSE](./LICENSE)).
