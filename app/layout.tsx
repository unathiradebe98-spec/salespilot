import type { Metadata, Viewport } from "next";
import InstallEntry from "./install-entry";

import "./globals.css";
import "./design-system.css";



export const metadata: Metadata = {
  title: "SalesPilot by Narwhal | Business Workspace",
  manifest: "/manifest.webmanifest",
  icons: { icon: { url: "/icon.svg", type: "image/svg+xml" }, apple: "/sp-icons/app-180.png" },
  applicationName: "SalesPilot",
  description: "Automate. Organise. Grow. A connected workspace for leads, deals, follow-ups and revenue.",
};

export const viewport: Viewport = { themeColor: "#032e59" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-ZA">
      <body>{children}<InstallEntry /></body>
    </html>
  );
}
