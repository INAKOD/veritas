# VERITAS — Evidence Intelligence Platform (v12.0 Final)

> *Not just detecting what's fake. Understanding what happened.*

[![Démo Live Vercel](https://img.shields.io/badge/Tester_Veritas_Live-veritas--nine--theta.vercel.app-10b981?style=for-the-badge&logo=vercel&logoColor=white)](https://veritas-nine-theta.vercel.app)
[![Veritas CI](https://github.com/INAKOD/veritas/actions/workflows/ci.yml/badge.svg)](https://github.com/INAKOD/veritas/actions/workflows/ci.yml)
![Tests](https://img.shields.io/badge/Tests_Automatis%C3%A9s-1525%2F1525_PASS-0ea5e9?style=for-the-badge)
![OpenAPI](https://img.shields.io/badge/OpenAPI_3.1-20_Endpoints-818cf8?style=for-the-badge)
![i18n](https://img.shields.io/badge/Languages-FR_%7C_EN_%7C_TR-f59e0b?style=for-the-badge)
![License](https://img.shields.io/badge/License-All_Rights_Reserved-ef4444?style=for-the-badge)

**Veritas** est une plateforme d’**Evidence Intelligence** trilingue (**Français / English / Türkçe**) qui combine **preuve cryptographique** (*Ed25519, SHA-256, Arbre de Merkle*), **forensique mathématique** (*FFT 2D, ELA, Loi de Benford, Entropie, dHash, Métadonnées PDF/PNG/C2PA*), **reconstruction de filiation numérique** (*Continuity Engine*), **attribution IA multimodale** (*5 modalités + garde-fou `INDETERMINATE`*), **Reality Gap**, **Unknown OOD**, **Dispute Protocol** et **Trusted Capture**.

- **Application Live (12 onglets trilingues `FR` / `EN` / `TR`)** : https://veritas-nine-theta.vercel.app
- **Spécification OpenAPI 3.1 (20 endpoints)** : https://veritas-nine-theta.vercel.app/api/v1/openapi.json
- **Rapport de Recherche Trilingue (FR / EN / TR)** : [docs/VERITAS_RESEARCH_REPORT_FR_EN_TR.md](./docs/VERITAS_RESEARCH_REPORT_FR_EN_TR.md)
- **Étude & Carte Mentale HD** : [docs/ETUDE_ET_MINDMAP.md](./docs/ETUDE_ET_MINDMAP.md)

![Carte Mentale VERITAS](./docs/assets/veritas-mindmap.jpg)

---

## Les 7 Piliers de Veritas Evidence Intelligence

1. **Veritas Continuity Engine (`src/core/continuity/`)** : Reconstruction de filiation numérique sur 20 transformations réelles + 5 distracteurs (`VERIFIED_LINK` vs `INFERRED_LINEAGE` vs `UNRELATED`, *Veritas Robustness Index*).
2. **Veritas AI DNA & Attribution 5 Modalités (`src/core/attribution/`)** : Séparation probabiliste stricte (*AI Generation Likelihood*, *AI Assisted Likelihood*, *AI Content Ratio*, $P(\text{Famille} \mid \text{IA})$ avec garde-fou `INDETERMINATE`) sur **Texte, Image/Face-Swap, Vidéo, Audio, Code** + **Enquêteur 9 Questions**.
3. **Veritas Adversarial Lab (`src/core/ml/benchmark.ts`)** : Suite de 10 attaques adversariales exécutable en direct.
4. **Veritas Reality Consistency Engine (`src/core/evidence/realityConsistency.ts`)** : Détection de contradictions sur 5 sous-systèmes (*Spatial, Temporel/Météo, Audio-Visuel, Physique éclairage/ombres, Documentaire*).
5. **Veritas Trusted Capture (`src/core/capture/`)** : Chaînage cryptographique de segments vidéo (`prevHash → chainHash`) + **Carte d’Intégrité Temporelle** par segment.
6. **Veritas Unknown Pattern Discovery (`src/core/evidence/unknownDetector.ts`)** : Détection *Out-of-Distribution* (OOD) de signatures inconnues.
7. **Veritas Independent Dispute Protocol (`src/core/evidence/disputeProtocol.ts`)** : Contre-expertise indépendante à 3 moteurs avec transparence des désaccords.

---

## Intégration Entreprise — SDK TypeScript (`sdk/veritas-client.ts`)

```ts
import { VeritasClient } from "./sdk/veritas-client";

const veritas = new VeritasClient("https://veritas-nine-theta.vercel.app");
const health = await veritas.health();
const cert = await veritas.signDocument({
  title: "Contrat-2026.pdf",
  author: "INAKOD",
  aiInvolvement: "none",
  content: "Contenu officiel certifié",
});
const lineage = await veritas.runContinuityBenchmark();
```

---

## Lancer en local & Exécuter les 1 525 tests

```bash
npm install
npm test        # 1 525 tests automatisés (23 suites Vitest)
npm run build   # Build de production Next.js
npm run dev     # http://localhost:3000
```

© 2026 **INAKOD** — *All Rights Reserved* (voir [LICENSE](./LICENSE)).
