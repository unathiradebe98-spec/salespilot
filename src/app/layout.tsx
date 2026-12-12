import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "./design-system.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

export const metadata: Metadata = {
  title: "SalesPilot | Business Sales Workspace",
  description: "A practical business sales workspace for managing leads, deals, quotations, follow-ups and revenue.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-ZA">
      <body className={inter.className}>{children}</body>
    </html>
  );
}
