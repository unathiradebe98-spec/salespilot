import assert from "node:assert/strict";
import type { PassThrough as ResponseFixture } from "node:stream";
import { test } from "node:test";
import { extractCatalogue, newCatalogueRows } from "../lib/package-import";
import { configuredCatalogue, isPublicV4 } from "../lib/package-source";
const now = "2026-12-18";
const offer = { "@type": "Offer", price: "899.00", priceCurrency: "ZAR", availability: "https://schema.org/InStock" };
const product = { "@type": "Product", name: "Linen Curtains", sku: "LC-01", offers: offer };
const html = (x: unknown) => `<script type="application/ld+json">${JSON.stringify(x)}</script>`;
test("reads direct ZAR offers, not inclusive guessed promotions", () => {
  const result = extractCatalogue(html({ "@graph": [product] }), "text/html", now);
  assert.deepEqual(result, { items: [{ sku: "LC-01", name: "Linen Curtains", price: 899, stock: "in", sale: null }], skipped: 0 });
});
test("unsupported and ambiguous offers are skipped", () => {
  const result = extractCatalogue(html([
    { ...product, sku: "a", offers: { ...offer, price: "from 899" } },
    { ...product, sku: "b", offers: { ...offer, priceCurrency: "USD" } },
    { ...product, sku: "c", offers: [offer, { ...offer, price: 500 }] },
    { ...product, sku: "d", offers: { ...offer, "@type": "AggregateOffer" } },
    { ...product, sku: "e", offers: { ...offer, priceValidUntil: "2026-12-17" } },
    { ...product, sku: "g", offers: { ...offer, priceValidUntil: "2026-12-20" } },
    { ...product, sku: "f", offers: { ...offer, priceSpecification: { price: 500 } } },
    { ...product, sku: "", offers: offer },
  ]), "text/html", now);
  assert.deepEqual(result, { items: [], skipped: 8 });
});
test("explicit feed promotions must use plausible dates and lower prices", () => {
  const p = { sku: "P-1", name: "Curtain package", currency: "ZAR", price: "899", stock: null };
  const json = JSON.stringify({ products: [
    { ...p, sale: { price: 749, starts: "2026-12-18", ends: "2026-12-20" } },
    { ...p, sku: "P-2", sale: { price: 749, starts: "2026-02-31", ends: "2026-12-20" } },
    { ...p, sku: "P-3", sale: { price: 999, starts: "2026-12-18", ends: "2026-12-20" } },
    { ...p, sku: "P-4", sale: { price: 749, starts: "2026-12-15", ends: "2026-12-17" } },
  ] });
  const result = extractCatalogue(json, "application/json", now);
  assert.equal(result.skipped, 3);
  assert.deepEqual(result.items[0].sale, { price: 749, starts: "2026-12-18", ends: "2026-12-20" });
  assert.equal(result.items[0].stock, "unknown");
});
test("does not truncate silently, merge case-insensitive duplicate SKUs or render HTML", () => {
  const data = [{ ...product, name: "<b>Linen</b>" }, { ...product, sku: "lc-01", offers: { ...offer, price: 749 } }];
  assert.deepEqual(extractCatalogue(html(data), "text/html", now), { items: [], skipped: 2 });
  const list = Array.from({ length: 52 }, (_, i) => ({ ...product, sku: String(i) }));
  assert.equal(extractCatalogue(html(list), "text/html", now).items.length, 50);
  assert.equal(extractCatalogue(html(list), "text/html", now).skipped, 2);
});
test("prepares only selected new entries and never assumes unknown stock", () => {
  const entry = { sku: "a", name: "A", price: 899, stock: "unknown" as const, sale: null };
  const rows = newCatalogueRows([entry, { ...entry, sku: "b" }, { ...entry, sku: "c" }], new Set(["a", "b"]), ["B"], "tenant");
  assert.deepEqual(rows, [{ organization_id: "tenant", name: "A", sku: "a", unit_price: 899, in_stock: false, promo_price: null, promo_start: null, promo_end: null }]);
});
test("pilot is off by default and binds one exact HTTPS URL to a workspace", () => {
  const map = JSON.stringify({ "org-1": "https://shop.example/list", bad: "http://shop.example/list" });
  assert.equal(configuredCatalogue(map, "org-1")?.href, "https://shop.example/list");
  for (const org of ["org-2", "constructor", "bad"]) assert.equal(configuredCatalogue(map, org), null);
  assert.equal(configuredCatalogue("", "org-1"), null);
  assert.equal(configuredCatalogue('{"a":"https://shop.example/list?token=abc"}', "a"), null);
});
test("outbound destination must be a public IPv4 address", () => {
  for (const addr of ["127.0.0.1", "10.1.2.3", "192.168.0.1", "169.254.169.254", "100.64.0.1", "240.0.0.1", "192.0.2.20", "::1"]) assert.equal(isPublicV4(addr), false);
  assert.equal(isPublicV4("93.184.215.14"), true);
});

test("an approved source response pays no attention to embedded URLs or follow-on redirects", async (t) => {
  const dns = (await import("node:dns/promises")).default;
  const https = (await import("node:https")).default;
  const { PassThrough } = await import("node:stream");
  const answers = ["93.184.215.14"];
  t.mock.method(dns, "resolve4", async () => answers);
  let delivered = 0;
  t.mock.method(https, "request", (url: URL, options: any, cb: (message: ResponseFixture) => void) => {
    const incoming = new PassThrough() as any;
    incoming.statusCode = url.pathname === "/catalogue" ? 200 : 302;
    incoming.headers = { "content-type": "text/html", location: "https://other.example/catalogue" };
    const result = new PassThrough();
    options.lookup(url.hostname, {family: 4}, (error: unknown, ip: string, family: number) => {
      assert.equal(error, null);
      assert.equal(ip, answers[0]);
      assert.equal(family, 4);
    });
    assert.equal(options.headers.Cookie, undefined);
    result.on("finish", () => {
      delivered++;
      cb(incoming);
      incoming.end(html({ ...product, url: "https://other.example/description" }));
    });
    return result;
  });
  const { fetchCatalogue } = await import("../lib/package-fetch");
  const source = new URL("https://fixture.example/catalogue");
  const [first, second] = await Promise.all([fetchCatalogue(source), fetchCatalogue(source)]);
  assert.equal(first.items[0].price, 899);
  assert.deepEqual(first, second);
  assert.equal(delivered, 1);
  await assert.rejects(fetchCatalogue(new URL("https://fixture.example/moved")), /Cannot read/);
  assert.equal(delivered, 2);
});
