import type { Metadata } from "next";
import { Geist } from "next/font/google";
import Link from "next/link";
import { appContactEmail } from "@/config/brand";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "OSNF Sports",
  description:
    "Sports schedules and results from commercially licensed data sources.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-dvh flex-col bg-black text-zinc-100">
        {children}
        <footer className="mt-auto border-t border-zinc-900 bg-black px-6 py-6 text-sm text-zinc-400">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-3 text-center">
            <p>
              Data from{" "}
              <a
                className="font-medium text-cyan-200 underline underline-offset-4"
                href="https://www.openligadb.de/"
                rel="noreferrer"
                target="_blank"
              >
                OpenLigaDB
              </a>
              , licensed under ODbL 1.0.
            </p>
            <div className="flex flex-wrap justify-center gap-x-5 gap-y-2">
              <Link
                className="underline underline-offset-4 hover:text-cyan-200"
                href="/resources"
              >
                Data resources
              </Link>
              <a
                className="underline underline-offset-4 hover:text-cyan-200"
                href={`mailto:${appContactEmail}`}
              >
                Contact: {appContactEmail}
              </a>
            </div>
            <p className="font-semibold tracking-wide text-zinc-300">
              Made by OSNF
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
