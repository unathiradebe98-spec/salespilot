"use client";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { usePathname } from "next/navigation";
import "./install-entry.css";

type InstallPrompt = Event & { prompt(): Promise<unknown>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export default function InstallEntry({inDashboard=false,visible=true}:{inDashboard?:boolean;visible?:boolean}) {
  const pathname = usePathname();
  const enabled = inDashboard || pathname === "/";
  const [ready, setReady] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [hint, setHint] = useState(false);
  const [isApple, setApple] = useState(false);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const display = matchMedia("(display-mode: standalone)");
    const appleHome = Boolean((navigator as Navigator & {standalone?: boolean}).standalone);
    const update = () => setStandalone(display.matches || appleHome);
    update();
    setApple(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    setReady(true);
    const onPrompt = (ev: Event) => {
      ev.preventDefault();
      setPrompt(ev as InstallPrompt);
    };
    const installed = () => { setStandalone(true); setHint(false); };
    display.addEventListener("change", update);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", installed);
    if (isSecureContext && "serviceWorker" in navigator)
      void navigator.serviceWorker.register("/sp-offline-worker.js").catch(() => {});
    return () => {
      display.removeEventListener("change", update);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", installed);
    };
  }, [enabled]);

  async function install() {
    if (!prompt) { setHint(!hint); return; }
    setPrompt(null);
    setHint(false);
    try {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      if (outcome === "accepted") setStandalone(true);
    } catch { setHint(true); }
  }

  if (!enabled || !ready || standalone || !visible) return null;
  return <section className={inDashboard?"spInstallTools spInstallInline":"spInstallTools"} aria-label="Install SalesPilot">
    <button type="button" aria-expanded={hint} aria-controls="spInstallHint" onClick={install}>
      <Download size={16} aria-hidden="true" /> Install SalesPilot
    </button>
    <p id="spInstallHint" hidden={!hint} role="status">{isApple ?
      "In Safari, tap Share, then Add to Home Screen. Select Open as Web App if shown." :
      "Look for Install or Apps in your browser’s menu or address bar. If it’s not offered, keep using SalesPilot in this tab."}</p>
  </section>;
}
