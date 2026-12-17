import type { Metadata } from "next";

import "./globals.css";
import "./design-system.css";



export const metadata: Metadata = {
  title: "SalesPilot by Narwhal | Business Workspace",
  applicationName: "SalesPilot",
  description: "Automate. Organise. Grow. A connected workspace for leads, deals, follow-ups and revenue.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-ZA">
      <body>{children}</body>
    </html>
  );
}
