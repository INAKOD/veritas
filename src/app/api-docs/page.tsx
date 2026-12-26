"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface OpenApiSpec {
  openapi: string;
  info: { title: string; version: string; description: string };
  paths: Record<
    string,
    Record<string, { summary: string; tags?: string[] }>
  >;
}

export default function ApiDocsPage() {
  const [spec, setSpec] = useState<OpenApiSpec | null>(null);
  const [liveOutput, setLiveOutput] = useState<string>("");
  const [activeEndpoint, setActiveEndpoint] = useState<string>("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/v1/openapi.json")
      .then((r) => r.json())
      .then((data) => setSpec(data))
      .catch(() => {});
  }, []);

  async function tryGetEndpoint(path: string) {
    setLoading(true);
    setActiveEndpoint(path);
    try {
      const res = await fetch(path);
      const json = await res.json();
      setLiveOutput(JSON.stringify(json, null, 2));
    } catch (err) {
      setLiveOutput(String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="wrap">
      <header className="header">
        <div>
          <Link href="/" className="brand-lockup" style={{ marginBottom: "0.75rem" }}>
            <img src="/brand/veritas-logo.jpg" alt="Veritas Logo" className="brand-mark" />
            <span>VERITAS</span>
          </Link>
          <div className="badge">
            <span className="dot" /> OpenAPI 3.1 Interactive Explorer — 20 Endpoints
          </div>
          <h1 className="title">VERITAS API Explorer</h1>
          <p className="subtitle">
            {spec?.info.description ??
              "Explore and live-test all 20 Veritas REST API endpoints."}
          </p>
        </div>
        <div className="actions">
          <Link href="/" className="btn btn-secondary">
            Accueil
          </Link>
          <Link href="/studio" className="btn btn-secondary">
            &larr; Veritas Studio
          </Link>
          <Link href="/dossier" className="btn btn-primary">
            Dossier Jury (PDF)
          </Link>
        </div>
      </header>

      <div className="grid-2">
        <section className="panel">
          <h2>Endpoints ({spec ? Object.keys(spec.paths).length : 20})</h2>
          <p className="panel-desc">
            Cliquez sur « Tester » sur n’importe quel endpoint GET pour voir la
            réponse JSON en direct depuis la production Vercel.
          </p>
          <div style={{ display: "grid", gap: "0.65rem" }}>
            {spec &&
              Object.entries(spec.paths).map(([path, methods]) =>
                Object.entries(methods).map(([method, meta]) => (
                  <div
                    key={`${method}-${path}`}
                    className="code-box"
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "0.75rem",
                    }}
                  >
                    <div>
                      <strong
                        style={{
                          color: method === "get" ? "#34d399" : "#00e5cc",
                          textTransform: "uppercase",
                          marginRight: "0.5rem",
                        }}
                      >
                        {method}
                      </strong>
                      <code>{path}</code>
                      <div style={{ color: "#94a3b8", fontSize: "0.75rem", marginTop: "0.2rem" }}>
                        {meta.summary}
                      </div>
                    </div>
                    {method === "get" && (
                      <button
                        className="btn btn-secondary"
                        style={{ padding: "0.35rem 0.7rem", fontSize: "0.78rem" }}
                        onClick={() => tryGetEndpoint(path)}
                        disabled={loading}
                      >
                        Tester
                      </button>
                    )}
                  </div>
                ))
              )}
          </div>
        </section>

        <section className="panel">
          <h2>Réponse Live {activeEndpoint ? `— ${activeEndpoint}` : ""}</h2>
          <p className="panel-desc">
            Spécification brute :{" "}
            <a
              href="/api/v1/openapi.json"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#00e5cc" }}
            >
              /api/v1/openapi.json
            </a>
          </p>
          <pre
            className="code-box"
            style={{ maxHeight: "640px", overflowY: "auto", whiteSpace: "pre-wrap" }}
          >
            {loading
              ? "Requête en cours..."
              : liveOutput ||
                "Cliquez sur « Tester » à gauche (ex: /api/v1/health, /api/v1/training/model, /api/v1/continuity/benchmark) pour inspecter la réponse en direct."}
          </pre>
        </section>
      </div>
    </div>
  );
}
