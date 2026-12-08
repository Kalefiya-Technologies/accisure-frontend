import type { ReactNode } from "react";
import type { Metadata } from "next";
import {
  IBM_Plex_Mono,
  Instrument_Serif,
  Manrope,
  Noto_Sans_Ethiopic,
} from "next/font/google";
import { Providers } from "@/app/components/Providers";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
});

const ibmMono = IBM_Plex_Mono({
  variable: "--font-ibm-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const ethiopic = Noto_Sans_Ethiopic({
  variable: "--font-ethiopic",
  subsets: ["ethiopic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "AcciSure | Motor Accident Assurance & Smart Claims Platform",
  description:
    "Modern motor insurance technology: instant accident intake, certified garage repairs, and transparent claims assurance.",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${manrope.variable} ${instrument.variable} ${ibmMono.variable} ${ethiopic.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-page font-sans text-midnight">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
