import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VERITAS — AI Provenance, Forensics & Certification Engine",
  description:
    "Verify, certify, and mathematically prove document authenticity and AI involvement using Ed25519 signatures, Merkle trees, and forensic algorithms.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
