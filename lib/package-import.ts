type Sale = { price: number; starts: string; ends: string };
export type CatalogueItem = {
  sku: string; name: string; price: number; stock: "in" | "out" | "unknown"; sale: Sale | null;
};
export type CataloguePreview = { items: CatalogueItem[]; skipped: number };
type Dict = Record<string, unknown>;
const object = (x: unknown): Dict | null =>
  x !== null && typeof x === "object" && !Array.isArray(x) ? x as Dict : null;
const parse = (raw: string): unknown => { try { return JSON.parse(raw); } catch { return null; } };
const label = (value: unknown, max: number) => {
  if (typeof value !== "string" || /[<>\x00-\x1f\x7f]/.test(value)) return null;
  const v = value.trim();
  return v.length && v.length <= max ? v : null;
};
const cents = (x: unknown) => {
  const v = typeof x === "number" || typeof x === "string" ? String(x).trim() : "";
  return /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : null;
};
const date = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^20\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  const t = new Date(value + "T00:00:00Z");
  return Number.isFinite(t.getTime()) && t.toISOString().slice(0,10) === value;
};
const schemaValue = (value: unknown, name: string) =>
  [name, "https://schema.org/" + name, "http://schema.org/" + name].some(tag => tag === value);
const hasType = (value: unknown, name: string) =>
  Array.isArray(value) ? value.some(v => schemaValue(v, name)) : schemaValue(value, name);
const typed = (v: unknown, name: string) => schemaValue(v, name) || hasType(object(v)?.["@type"], name) || schemaValue(object(v)?.["@id"], name);

function parseItem(row: Dict, feed: boolean, today: string): CatalogueItem | null {
  const sku = label(row.sku, 80);
  const name = label(row.name, 120);
  const one = Array.isArray(row.offers) && row.offers.length === 1 ? row.offers[0] : row.offers;
  const data = feed ? row : object(one);
  if (!sku || !name || !data || (feed ? data.currency : data.priceCurrency) !== "ZAR") return null;
  if (!feed && (!hasType(data["@type"], "Offer") || data.priceSpecification != null ||
      data.eligibleQuantity != null || data.eligibleCustomerType != null || data.eligibleRegion != null ||
      data.businessFunction != null || data.validFrom != null || data.validThrough != null ||
      data.priceValidUntil != null)) return null;
  const amount = cents(data.price);
  if (amount === null) return null;
  const stock = feed ? (data.stock === true ? "in" : data.stock === false ? "out" : "unknown")
    : typed(data.availability, "InStock") ? "in" : typed(data.availability, "OutOfStock") ? "out" : "unknown";
  let sale: Sale | null = null;
  if (feed && data.sale != null) {
    const offer = object(data.sale), amountOnSale = cents(offer?.price);
    if (!offer || amountOnSale === null || amountOnSale >= amount || !date(offer.starts) ||
        !date(offer.ends) || offer.starts > offer.ends || offer.ends < today) return null;
    sale = { price: amountOnSale / 100, starts: offer.starts, ends: offer.ends };
  }
  return { sku, name, price: amount / 100, stock, sale };
}

export function extractCatalogue(body: string, mime: string, today: string): CataloguePreview {
  const feed = mime === "application/json" && Array.isArray(object(parse(body))?.products);
  const roots: unknown[] = [];
  if (feed) roots.push(object(parse(body))?.products);
  else if (mime === "application/json" || mime === "application/ld+json") roots.push(parse(body));
  else if (mime === "text/html") {
    const scripts = /<script\b([^>]*?)>([\s\S]*?)<\/script\s*>/gi;
    for (const [, attributes, json] of body.matchAll(scripts)) {
      if (/(?:^|\s)type\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json'|application\/ld\+json(?=\s|$))/i.test(attributes))
        roots.push(parse(json));
    }
  }
  let skipped = 0;
  const seen = new Map<string, CatalogueItem | null>();
  const add = (x: unknown, depth = 0) => {
    if (depth > 20) { skipped++; return; }
    if (Array.isArray(x)) { x.forEach(v => add(v, depth + 1)); return; }
    const row = object(x);
    if (!row) { if (feed) skipped++; return; }
    if (!feed && !hasType(row["@type"], "Product")) {
      for (const key of ["@graph", "itemListElement", "item", "mainEntity", "hasVariant"])
        if (row[key] != null) add(row[key], depth + 1);
      return;
    }
    const item = parseItem(row, feed, today);
    const key = label(row.sku, 80)?.toLowerCase();
    if (!item) skipped++;
    if (!key) return;
    if (seen.has(key)) {
      if (seen.get(key)) skipped++;
      if (item) skipped++;
      seen.set(key, null);
    } else seen.set(key, item);
  };
  roots.forEach(root => add(root));
  const all = [...seen.values()].filter((x): x is CatalogueItem => x !== null);
  return { items: all.slice(0, 50), skipped: skipped + Math.max(0, all.length - 50) };
}

export function newCatalogueRows(items: CatalogueItem[], selected: Set<string>, currentSkus: string[], org: string) {
  const existing = new Set(currentSkus.map(sku => sku.trim().toLowerCase()));
  return items.filter(item => selected.has(item.sku) && !existing.has(item.sku.toLowerCase()))
    .map(item => ({
      organization_id: org, name: item.name, sku: item.sku, unit_price: item.price, in_stock: item.stock === "in",
      promo_price: item.sale?.price ?? null, promo_start: item.sale?.starts ?? null, promo_end: item.sale?.ends ?? null,
    }));
}
