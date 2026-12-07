import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "BanyuBiru Presensi",
    template: "%s · BanyuBiru",
  },
  description:
    "Presensi karyawan BanyuBiru berbasis lokasi, lembur, dan penggajian.",
  applicationName: "BanyuBiru Presensi",
  robots: { index: false, follow: false },
  appleWebApp: { title: "Presensi", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf8e6" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1309" },
  ],
};

const themeScript = `try{var t=localStorage.getItem("bb-theme");var d=t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches);if(d){document.documentElement.classList.add("dark");document.documentElement.style.colorScheme="dark"}}catch(e){}`;

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script
          nonce={nonce}
          // Applies the saved theme before first paint to avoid a flash.
          dangerouslySetInnerHTML={{ __html: themeScript }}
        />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
