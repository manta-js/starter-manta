import type { Metadata } from "next"
import localFont from "next/font/local"
import "./globals.css"
import { DemoProvider } from "@/lib/demo-store"
import { getPublicConfig } from "@/lib/server/config"

const inter = localFont({
  src: "../../public/media/inter.ttf",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
})

const fjalla = localFont({
  src: "../../public/media/fjalla-one.ttf",
  variable: "--font-fjalla",
  weight: "400",
  display: "swap",
})

export const metadata: Metadata = {
  title: "Manta — Everyday essentials",
  description: "Explore the Manta storefront and business workspace.",
  robots: { index: false, follow: false },
  icons: { icon: "/favicon.svg" },
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${fjalla.variable}`}>
        <DemoProvider config={getPublicConfig()}>{children}</DemoProvider>
      </body>
    </html>
  )
}
