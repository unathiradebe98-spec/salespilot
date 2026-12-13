import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "./design-system.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Narwhal | Business Workspace",
  applicationName: "Narwhal",
  description: "Automate. Organise. Grow. A connected workspace for leads, deals, follow-ups and revenue.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-ZA">
      <body className={inter.className}>{children}</body>
    </html>
  );
}
