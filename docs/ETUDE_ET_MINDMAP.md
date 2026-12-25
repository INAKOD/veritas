# VERITAS — Étude Complète, Carte Mentale & Architecture Visuelle

Ce document présente la **carte mentale**, l’**architecture technique**, les **ressources nécessaires**, les **exemples visuels** et la **feuille de route 7 jours** du projet **Veritas**.

## 1. Carte Mentale Complète (Mind Map)

![Carte Mentale VERITAS](./assets/veritas-mindmap.jpg)

## 2. Architecture Système & Pipeline

![Architecture Système & Pipeline VERITAS](./assets/veritas-architecture.jpg)

```mermaid
flowchart LR
    subgraph IN["1. ENTRÉES"]
        A1["Document / PDF"]
        A2["Texte / Article"]
        A3["Caméra Live"]
        A4["Projet Multi-Fichiers"]
    end

    subgraph ENG["2. MOTEURS D'ANALYSE PARALLÈLES"]
        B1["Cryptographie\n(SHA-256, Merkle, Ed25519)"]
        B2["Forensique Maths\n(FFT 2D, ELA, Benford, pHash)"]
        B3["Vision & Anti-Spoofing\n(Homographie, Moiré, OCR)"]
        B4["Modèles IA Open Source\n(Perplexité, CLIP/ONNX, NLI)"]
    end

    subgraph FUS["3. CERVEAU VERITAS"]
        C1["Méta-Modèle de Fusion\n& Calibration des Scores"]
    end

    subgraph OUT["4. PREUVES & RÉSULTATS"]
        D1["Veritas Trust Score (0-100)"]
        D2["Heatmap des Falsifications"]
        D3["Certificat Signé + QR Code"]
    end

    A1 & A2 & A3 & A4 --> B1 & B2 & B3 & B4
    B1 & B2 & B3 & B4 --> C1
    C1 --> D1 & D2 & D3
```

## 3. Feuille de Route 7 Jours & Objectif 80+ Tests

![Feuille de Route 7 Jours VERITAS](./assets/veritas-roadmap-7days.jpg)

- **Jour 1 (Fait — 23 tests)** : Socle Next.js/TypeScript, Cryptographie (`SHA-256`, `Merkle`, `Ed25519`, `QR Code`), API `/api/v1/certify/*`, Veritas Studio.
- **Jour 2 (+25 tests → 48)** : Moteur Mathématique & Forensique (`FFT 2D`, `ELA`, `Loi de Benford`, `Entropie / Burstiness`, `pHash`).
- **Jour 3 (+17 tests → 65)** : Vision, OCR & Caméra Live (redressement, anti-spoofing moiré).
- **Jours 4–5 (+20 tests → 85)** : Modèles IA Open Source, API Datasets & Training, Méta-Modèle Veritas.
- **Jours 6–7 (+20 tests → 105+)** : Stress-tests adversariaux, benchmark complet et démo finale sur Vercel.
