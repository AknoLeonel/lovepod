import type { Metadata, Viewport } from "next";
import { Anton, Geist, Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Fontes da vitrine pública: Anton (títulos, no estilo da logo) e Plus Jakarta Sans (texto e preços)
const anton = Anton({
  variable: "--font-anton",
  weight: "400",
  subsets: ["latin"],
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LOVEPOD | O Melhor Pod Descartável da Região",
  description: "Entrega expressa de pods descartáveis. Selecione sua cidade e acesse o catálogo VIP.",
  icons: {
    icon: "/logolove.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#030303",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} ${anton.variable} ${jakarta.variable} font-sans antialiased bg-surface text-zinc-100 selection:bg-pink-500 selection:text-white min-h-screen`}
      >
        {children}
      </body>
    </html>
  );
}
