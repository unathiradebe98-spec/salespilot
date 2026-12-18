"use client";
import { useEffect, useState } from "react";

const key = "salespilot:data-saver:v1";
type NetworkNavigator = Navigator & { connection?: {saveData?: boolean} };
export function readDataSaver(value: string | null, network: boolean) {
  return value === "on" || (value !== "off" && network);
}
export default function DataSaver() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let stored: string | null = null;
    try { stored = localStorage.getItem(key); } catch {}
    const next = readDataSaver(stored, Boolean((navigator as NetworkNavigator).connection?.saveData));
    setEnabled(next);
    document.documentElement.dataset.spDataSaver = next ? "on" : "off";
  }, []);
  function change(next: boolean) {
    setEnabled(next);
    document.documentElement.dataset.spDataSaver = next ? "on" : "off";
    try { localStorage.setItem(key, next ? "on" : "off"); } catch {}
  }
  return <div className="card stack spDataSaver">
    <h2>Data Saver</h2>
    <label><input type="checkbox" checked={enabled} onChange={e=>change(e.target.checked)} /> Use smaller Academy preview images</label>
    <small>Saved on this device. No customer records are stored for offline access.</small>
  </div>;
}
