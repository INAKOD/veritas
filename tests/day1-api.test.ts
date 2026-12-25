import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET as healthGet } from "@/app/api/v1/health/route";
import { POST as signPost } from "@/app/api/v1/certify/sign/route";
import { POST as verifyPost } from "@/app/api/v1/certify/verify/route";

function makeJsonRequest(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Veritas Day 1 — API Endpoints (/api/v1/*)", () => {
  it("18. GET /api/v1/health returns operational status and active authority key", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.service).toBe("veritas-engine");
    expect(json.status).toBe("operational");
    expect(json.modules.cryptography.status).toBe("active");
    expect(json.modules.cryptography.authorityKeyId).toMatch(/^vk_[0-9a-f]{16}$/);
  });

  it("19. POST /api/v1/certify/sign certifies a text document and returns QR SVG", async () => {
    const req = makeJsonRequest("http://localhost/api/v1/certify/sign", {
      title: "Communiqué Officiel",
      author: "INAKOD",
      aiInvolvement: "none",
      content: "Version officielle approuvée.",
    });

    const res = await signPost(req);
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.status).toBe("certified");
    expect(json.certificate.algorithm).toBe("Ed25519");
    expect(json.qrSvg).toContain("<svg");
  });

  it("20. POST /api/v1/certify/sign + /verify full roundtrip returns AUTHENTIC", async () => {
    const content = "Preuve numérique Veritas #20";
    const signRes = await signPost(
      makeJsonRequest("http://localhost/api/v1/certify/sign", {
        title: "Preuve.txt",
        author: "INAKOD",
        aiInvolvement: "assisted",
        aiModelsUsed: ["Veritas"],
        content,
      })
    );
    const signed = await signRes.json();

    const verifyRes = await verifyPost(
      makeJsonRequest("http://localhost/api/v1/certify/verify", {
        certificate: signed.certificate,
        content,
      })
    );
    expect(verifyRes.status).toBe(200);
    const verified = await verifyRes.json();
    expect(verified.valid).toBe(true);
    expect(verified.verdict).toBe("AUTHENTIC");
  });

  it("21. POST /api/v1/certify/verify flags TAMPERED when content is altered", async () => {
    const signRes = await signPost(
      makeJsonRequest("http://localhost/api/v1/certify/sign", {
        title: "Facture.txt",
        author: "INAKOD",
        aiInvolvement: "none",
        content: "Total: 500 EUR",
      })
    );
    const signed = await signRes.json();

    const verifyRes = await verifyPost(
      makeJsonRequest("http://localhost/api/v1/certify/verify", {
        certificate: signed.certificate,
        content: "Total: 5000 EUR",
      })
    );
    const verified = await verifyRes.json();
    expect(verified.valid).toBe(false);
    expect(verified.verdict).toBe("TAMPERED");
  });

  it("22. POST /api/v1/certify/sign supports base64 binary documents", async () => {
    const binaryBase64 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]).toString(
      "base64"
    );
    const signRes = await signPost(
      makeJsonRequest("http://localhost/api/v1/certify/sign", {
        title: "scan.png",
        author: "INAKOD",
        contentType: "image/png",
        aiInvolvement: "none",
        contentBase64: binaryBase64,
      })
    );
    expect(signRes.status).toBe(201);
    const signed = await signRes.json();

    const verifyRes = await verifyPost(
      makeJsonRequest("http://localhost/api/v1/certify/verify", {
        certificate: signed.certificate,
        contentBase64: binaryBase64,
      })
    );
    const verified = await verifyRes.json();
    expect(verified.valid).toBe(true);
    expect(verified.verdict).toBe("AUTHENTIC");
  });

  it("23. POST /api/v1/certify/sign rejects malformed payload with 400", async () => {
    const req = makeJsonRequest("http://localhost/api/v1/certify/sign", {
      title: "",
      author: "INAKOD",
      aiInvolvement: "invalid_value",
    });
    const res = await signPost(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe("INVALID_REQUEST");
  });
});
