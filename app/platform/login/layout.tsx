import type { ReactNode } from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Platform Login",
  robots: { index: false, follow: false },
};

export default function PlatformLoginLayout({ children }: { children: ReactNode }) {
  return children;
}
