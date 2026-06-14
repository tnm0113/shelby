import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/Providers";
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
  title: "Shelby Player",
  description: "Decentralized video player powered by Shelby Protocol",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-zinc-950 text-white">
        <Providers>
          {children}
          <footer className="mt-auto border-t border-zinc-800 px-6 py-4">
            <div className="flex flex-col items-center justify-between gap-2 text-xs text-zinc-500 sm:flex-row">
              <span>
                Powered by{" "}
                <a
                  href="https://docs.shelby.xyz"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-zinc-400 underline-offset-2 hover:text-white hover:underline"
                >
                  Shelby Protocol
                </a>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Shelbynet (Testnet)
              </span>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
