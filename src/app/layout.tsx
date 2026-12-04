import type { Metadata, Viewport } from "next";
import { Toast } from "@/components/Toast";
import { ConfirmProvider } from "@/components/sheet";
import { getProfile } from "@/lib/session";
// Betűk helyben (a next/font/google ebben a Next verzióban nem fordul le).
import "@fontsource-variable/manrope";
import "@fontsource-variable/unbounded";
import "./globals.css";

export const metadata: Metadata = {
  title: "Garas",
  description: "Személyes pénzügyek: kiadások, keretek, megtakarítások, célok.",
  appleWebApp: { capable: true, title: "Garas", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icons/favicon-32.png", sizes: "32x32", media: "(prefers-color-scheme: light)" },
      { url: "/icons/favicon-dark-32.png", sizes: "32x32", media: "(prefers-color-scheme: dark)" },
      { url: "/icons/icon-192.png", sizes: "192x192" },
    ],
    apple: "/icons/apple-touch-180.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F3F3EF" },
    { media: "(prefers-color-scheme: dark)", color: "#0D0D0C" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  const style = {
    "--accent-light": profile?.accent_light ?? "#7B61FF",
    "--accent-dark": profile?.accent_dark ?? "#3D7BFF",
  } as React.CSSProperties;

  return (
    <html
      lang="hu"
      data-theme={profile?.theme ?? "system"}
      style={style}
    >
      <body className="min-h-dvh antialiased">
        <ConfirmProvider>{children}</ConfirmProvider>
        <Toast />
      </body>
    </html>
  );
}
