import QRCode from "qrcode";
import type { VeritasCertificate } from "./signer";

export interface VeritasQrPayload {
  v: 1;
  id: string;
  sha256: string;
  merkle: string;
  ai: string;
  key: string;
  ts: string;
}

/**
 * Builds a compact QR payload and renders it as an inline SVG string.
 */
export async function generateCertificateQrSvg(
  certificate: VeritasCertificate
): Promise<{ qrPayload: VeritasQrPayload; svg: string }> {
  const qrPayload: VeritasQrPayload = {
    v: 1,
    id: certificate.payload.certificateId,
    sha256: certificate.payload.contentSha256.slice(0, 32),
    merkle: certificate.payload.merkleRoot.slice(0, 32),
    ai: certificate.payload.aiInvolvement,
    key: certificate.payload.keyId,
    ts: certificate.payload.issuedAt,
  };

  const svg = await QRCode.toString(JSON.stringify(qrPayload), {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
    color: {
      dark: "#f1f5f9",
      light: "#0f1422",
    },
  });

  return { qrPayload, svg };
}
