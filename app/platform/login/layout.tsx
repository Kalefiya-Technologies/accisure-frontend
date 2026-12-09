import type { ReactNode } from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Platform Administrator",
  robots: { index: false, follow: false },
};

export default function PlatformLoginLayout({ children }: { children: ReactNode }) {
  return children;
}
