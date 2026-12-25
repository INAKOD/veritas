# VERITAS — AI Provenance, Forensics & Certification Engine

**Veritas** est une plateforme d'intelligence artificielle et de cryptographie conçue pour **vérifier, analyser, prouver et certifier** l'authenticité des documents, textes, images, flux vidéo et projets numériques — et déterminer de manière transparente si une IA ou une falsification est intervenue.

## Objectifs du projet (Sprint 7 jours)

1. **Certification Cryptographique** : Empreintes SHA-256, Arbres de Merkle, signatures Ed25519 et QR codes vérifiables (inspiré du standard C2PA).
2. **Moteur Mathématique & Forensique** : Transformée de Fourier Rapide (FFT 2D), Error Level Analysis (ELA), Loi de Benford, hachage perceptuel (pHash/dHash), perplexité et burstiness.
3. **Vision & Caméra Live** : Scan de documents filmés, redressement de perspective, OCR et détection anti-spoofing (écran vs papier réel).
4. **Ensemble Open Source & Méta-Modèle** : Fusion de modèles open source (vision, détection IA, NLI fact-checking) + méta-classifieur entraîné sur mesure.
5. **API Boostée (Inférence & Entraînement)** : API FastAPI modulaire (`/analyze`, `/certify`, `/datasets`, `/training`, `/benchmark`).
6. **Batterie de 80+ Tests Automatisés** : Tests unitaires, forensiques, adversariaux et de performance.

## Architecture prévue

```text
veritas/
├── api/            # API FastAPI (analyse, certification, datasets, training, benchmark)
├── core/           # Cryptographie (Ed25519, Merkle), maths & forensique (FFT, ELA, Benford)
├── models/         # Modèles open source & méta-modèle Veritas
├── vision/         # Pipeline caméra live, anti-spoofing & OCR
├── tests/          # Suite de 80+ tests automatisés
├── index.html      # Portail web Veritas (déployé sur Vercel)
└── README.md
```

## Statut

- [x] Espace local, dépôt GitHub public et projet Vercel initialisés
- [ ] Jour 1 : Socle API FastAPI + Module cryptographique + 15 premiers tests
- [ ] Jour 2 : Moteur mathématique & forensique (FFT, ELA, Benford, pHash)
- [ ] Jour 3 : Vision, OCR & Caméra Live (WebSocket + anti-spoofing)
- [ ] Jour 4 : Jumelage des modèles open source (Vision, Texte IA, NLI)
- [ ] Jour 5 : API d'entraînement & Méta-Modèle Veritas
- [ ] Jour 6 : 80+ tests automatisés & stress-tests adversariaux
- [ ] Jour 7 : Interface complète & documentation
