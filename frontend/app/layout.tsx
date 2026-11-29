import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";

export const metadata: Metadata = {
  title: "Observatório de Vulnerabilidade Socioenergética de Salvador",
  description:
    "Análise socioeconômica, habitacional, urbana e energética dos bairros Beiru/Tancredo Neves e Pernambués em Salvador (BA) com dados oficiais IBGE, IPEA e EPE.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <Navbar />
        <DisclaimerBanner />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
        <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
          <div className="mx-auto max-w-7xl px-4">
            Observatório de Vulnerabilidade Socioenergética de Salvador ·
            Fontes oficiais: IBGE (Censo 2022), IPEA (Atlas IVS) e EPE (Anuário
            2025) · IEVS Exploratório (não oficial).
          </div>
        </footer>
      </body>
    </html>
  );
}
