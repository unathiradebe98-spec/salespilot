"use client";

import { useRef, useState, type FormEvent } from "react";
import { newCatalogueRows, type CataloguePreview } from "@/lib/package-import";

type Rows = ReturnType<typeof newCatalogueRows>;
const zar = new Intl.NumberFormat("en-ZA", { currency: "ZAR", style: "currency" });
export default function PackageImportPanel({ org, skus, insert, refresh }: {
  org: string;
  skus: string[];
  insert: (rows: Rows) => Promise<void>;
  refresh: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [preview, setPreview] = useState<CataloguePreview | null>(null);
  const [selected, setSelected] = useState(new Set<string>());
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const existing = new Set(skus.map(sku => sku.trim().toLowerCase()));
  const rows = preview ? newCatalogueRows(preview.items, selected, skus, org) : [];
  function reset() {
    setPreview(null);
    setSelected(new Set());
    setStatus("");
  }
  async function load(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current) return;
    lock.current = true;
    reset();
    setBusy(true);
    try {
      const response = await fetch("/api/catalog-preview", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organization: org, url: url.trim() }),
      });
      const data = await response.json();
      if (!response.ok) { setStatus(data.error || "Couldn't preview this catalogue."); return; }
      setPreview(data);
      setStatus(data.items.length ? "Nothing has been saved. Select the packages you want to add." :
        "No packages with a clear rand price and item code were found. Try an approved product feed or add products manually.");
    } catch { setStatus("Couldn't preview this catalogue. Try again."); }
    finally { lock.current = false; setBusy(false); }
  }
  async function save() {
    if (lock.current || !rows.length) return;
    lock.current = true;
    setBusy(true);
    setStatus("");
    let saved = false;
    try {
      await insert(rows);
      saved = true;
      reset();
      await refresh();
      setStatus(rows.length === 1 ? "1 package added. No customer was notified." : `${rows.length} packages added. No customer was notified.`);
    } catch {
      setStatus(saved ? "Packages were saved. Refresh Products to see them." :
        "Couldn’t confirm the import. Refresh Products before trying again; a selected item code may already exist.");
      if (!saved) { setPreview(null); setSelected(new Set()); }
    } finally { lock.current = false; setBusy(false); }
  }
  return <div className="spWebsiteImport">
    <button type="button" className="spSoft" disabled={busy} aria-expanded={open}
      aria-controls="website-import" onClick={() => { reset(); setOpen(!open); }}>
      Import from website
    </button>
    {open && <div id="website-import">
      <form onSubmit={load}>
        <label>Company catalogue link
          <input required type="url" maxLength={1000} placeholder="https://your-shop.co.za/catalogue"
            value={url} onChange={e => { setUrl(e.target.value); reset(); }} disabled={busy}/>
        </label>
        <button type="submit" disabled={busy}>{busy && !preview ? "Checking…" : "Preview packages"}</button>
      </form>
      <p role="status">{status}</p>
      {preview && <>
        {preview.items.length > 0 && <small>Check each price before importing. Only explicit feed promotions are saved as promotions.</small>}
        {preview.skipped > 0 && <p>{preview.skipped} not shown: incomplete details, repeated item codes or the 50-package limit.</p>}
        {preview.items.map(item => {
          const present = existing.has(item.sku.toLowerCase());
          return <label key={item.sku} className="spWebsiteImportRow">
            <input type="checkbox" disabled={busy || present} checked={!present && selected.has(item.sku)}
              onChange={e => {
                const checked = e.target.checked;
                setSelected(prior => { const next = new Set(prior); if (checked) next.add(item.sku); else next.delete(item.sku); return next; });
              }}/>
            <span><strong>{item.name}</strong> · {item.sku} · {zar.format(item.price)}
              {item.sale && <small>Promo: {zar.format(item.sale.price)} · {item.sale.starts} to {item.sale.ends}</small>}
              {present ? <small>Already in Products. This import will not change it.</small> :
               item.stock === "unknown" ? <small>Stock not stated. Saved as out of stock until confirmed.</small> : null}
            </span>
          </label>;
        })}
        {preview.items.length > 0 && <button type="button" disabled={busy || !rows.length} onClick={save}>
          {busy ? "Saving…" : `Import selected (${rows.length})`}
        </button>}
      </>}
    </div>}
  </div>;
}
