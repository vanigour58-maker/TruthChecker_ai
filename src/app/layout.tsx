import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TruthCheck AI — 2-Step AI Answer Verification",
  description:
    "Verify AI-generated answers against live web search results with inline factual highlighting and an evidence inspector.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}

