"use client";

import { useState } from "react";
import type {
  AiInvolvementLevel,
  VerificationResult,
  VeritasCertificate,
} from "@/core/crypto/signer";

export default function VeritasStudioPage() {
  const [title, setTitle] = useState("Rapport d'Audit Veritas");
  const [author, setAuthor] = useState("INAKOD");
  const [aiInvolvement, setAiInvolvement] =
    useState<AiInvolvementLevel>("assisted");
  const [aiModels, setAiModels] = useState("Veritas-v0.1, Qwen2.5");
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
        body: JSON.stringify({
          certificate,
          content: targetContent,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setVerification(data);
      }
    } finally {
      setVerifying(false);
    }
  }

  function simulateTamper() {
    const tampered = `${verifyContent} [MODIFIÉ]`;
    setVerifyContent(tampered);
    void handleVerify(tampered);
  }

  return (
    <div className="wrap">
      <header className="header">
        <div>
          <div className="badge">
            <span className="dot" /> Veritas v0.1 — Jour 1 : Preuve
            Cryptographique Active
          </div>
          <h1 className="title">VERITAS Studio</h1>
          <p className="subtitle">
            Certifiez un document ou un projet avec signature asymétrique{" "}
            <strong>Ed25519</strong>, empreinte <strong>SHA-256</strong>,{" "}
            <strong>Arbre de Merkle</strong> et <strong>QR Code</strong>{" "}
            vérifiable.
          </p>
        </div>
        <div className="pill-row">
          <span className="pill">Ed25519</span>
          <span className="pill">SHA-256</span>
          <span className="pill">Merkle Tree</span>
          <span className="pill">API /api/v1/*</span>
        </div>
      </header>

      <div className="grid-2">
        <section className="panel">
          <h2>1. Certifier un Document / Contenu</h2>
          <p className="panel-desc">
            Générez un passeport cryptographique infalsifiable prouvant
            l’intégrité et le niveau d’intervention de l’IA.
          </p>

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
            <label htmlFor="models">Modèles IA utilisés (optionnel)</label>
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
              {signing ? "Signature en cours..." : "Sceller & Générer Certificat"}
            </button>
          </div>
        </section>

        <section className="panel">
          <h2>2. Certificat Veritas & Vérification Live</h2>
          <p className="panel-desc">
            Testez la vérification cryptographique ou simulez une falsification
            d’un seul caractère.
          </p>

          {!certificate ? (
            <div className="code-box">
              Cliquez sur « Sceller & Générer Certificat » à gauche pour créer
              votre premier certificat Ed25519 + QR Code.
            </div>
          ) : (
            <>
              <div className="code-box">
                <div>
                  <strong>ID :</strong> {certificate.payload.certificateId}
                </div>
                <div>
                  <strong>SHA-256 :</strong> {certificate.payload.contentSha256}
                </div>
                <div>
                  <strong>Merkle Root :</strong> {certificate.payload.merkleRoot}
                </div>
                <div>
                  <strong>Intervention IA :</strong>{" "}
                  {certificate.payload.aiInvolvement}
                </div>
                <div>
                  <strong>Clé :</strong> {certificate.payload.keyId} (Ed25519)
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
                    Embarque l’ID du certificat, l’empreinte SHA-256, la racine
                    de Merkle, le statut IA et l’horodatage.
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
    </div>
  );
}
