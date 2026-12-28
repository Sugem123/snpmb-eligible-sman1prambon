import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SNPMB Eligible — Sistem Penentuan Siswa Eligible SNBP",
  description:
    "Platform pemeringkatan siswa eligible SNPMB (SNBP) berbasis akreditasi sekolah, e-Rapor PDSS, agregasi nilai mata pelajaran Semester 1–5, dan tie-breaker prestasi.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Newsreader:opsz,wght@6..72,500;6..72,600;6..72,700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        style={
          {
            "--font-plus-jakarta": '"Plus Jakarta Sans"',
            "--font-newsreader": '"Newsreader"',
            "--font-jetbrains-mono": '"JetBrains Mono"',
          } as React.CSSProperties
        }
        className="min-h-screen bg-[#f8fafc] font-sans text-slate-900 antialiased selection:bg-indigo-100 selection:text-indigo-900"
      >
        {children}
      </body>
    </html>
  );
}
