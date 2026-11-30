import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Klinika — Clinic Operations Platform",
    template: "%s · Klinika",
  },
  description:
    "Klinika is a multi-tenant SaaS platform for small clinics to manage appointments, patients, staff, and billing — securely and affordably.",
  applicationName: "Klinika",
  authors: [{ name: "Juwantara Digital Studio" }],
  metadataBase: new URL("https://klinika.example.com"),
  openGraph: {
    title: "Klinika — Clinic Operations Platform",
    description:
      "Manage appointments, patients, staff, and billing in one secure platform.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${bricolage.variable} ${mono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
