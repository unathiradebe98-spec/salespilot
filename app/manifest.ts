import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "SalesPilot by Narwhal", short_name: "SalesPilot", lang: "en-ZA",
    description: "A simple workspace for retail salespeople.",
    start_url: "/", scope: "/", display: "standalone",
    background_color: "#ffffff", theme_color: "#032e59",
    icons: [
      { src: "/sp-icons/app-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/sp-icons/app-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/sp-icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
