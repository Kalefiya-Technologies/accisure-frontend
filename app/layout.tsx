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

// Variable-only fonts: disable preload so the browser doesn't warn about
// unused <link rel="preload"> for faces that aren't applied via className.
const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  preload: false,
});

const ibmMono = IBM_Plex_Mono({
  variable: "--font-ibm-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  preload: false,
});

const ethiopic = Noto_Sans_Ethiopic({
  variable: "--font-ethiopic",
  subsets: ["ethiopic"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "AcciSure | Car Accident Management Platform",
  description:
    "One platform for car accident reporting, police investigations, insurance claims, vehicle repairs and settlements.",
  verification: {
    google: "VuleZ4fHxxsCPtQSiLz8lgVtgmMRvAqNfmXi-ADeS7k",
  },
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
      <body
        className={`${manrope.className} flex min-h-full flex-col bg-page font-sans text-midnight`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
