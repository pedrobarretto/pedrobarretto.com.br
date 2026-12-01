import type { Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import { FolderClipDefs } from "@/components/folder-art";
import { ThemeProvider } from "@/lib/theme-context";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://pedrobarretto.com.br"),
  title: {
    default: "Pedro Barretto",
    template: "%s — Pedro Barretto",
  },
  description:
    "Software engineer in Brazil. Building ChatDeIA, Pace, and other things for the web and iOS.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/*
          The theme follows the visitor's clock, which the server can't know.
          Setting the class before first paint stops night visitors from
          seeing the light theme flash by (and every colour transition on the
          page animating out of it). Same hours as getThemeForTime().
        */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "var h=new Date().getHours();document.documentElement.classList.add(h>=7&&h<17?'light':'dark')",
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <FolderClipDefs />
        <ThemeProvider>
          {children}
        </ThemeProvider>
        <Script
          src="https://chatde.ia.br/embed.js"
          data-chatdeia-slug="pedrobarretto"
          data-mode="bubble"
          data-color="#000000"
          strategy="lazyOnload"
        />
      </body>
    </html>
  );
}
