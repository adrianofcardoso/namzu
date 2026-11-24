import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Source_Sans_3, Source_Serif_4 } from "next/font/google";
import "./globals.css";

// Leitura longa pede serifa nos títulos e uma sans de x-height generoso no corpo; a mono fica só para código e dados.
const serifa = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif", display: "swap" });
const sans = Source_Sans_3({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = { title: "namzu", description: "Aprenda programação praticando." };
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f6efdf" }, { media: "(prefers-color-scheme: dark)", color: "#1b1611" }],
};

// Aplica o tema salvo antes da primeira pintura, para não piscar claro e depois escuro.
const TEMA = `try{var t=localStorage.getItem("namzu:tema");if(t==="claro"||t==="escuro")document.documentElement.dataset.tema=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${serifa.variable} ${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: TEMA }} /></head>
      <body>{children}</body>
    </html>
  );
}
