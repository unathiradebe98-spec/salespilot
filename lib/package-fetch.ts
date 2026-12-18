import { resolve4 } from "node:dns/promises";
import { request } from "node:https";
import { extractCatalogue, type CataloguePreview } from "./package-import";
import { isPublicV4 } from "./package-source";

const maxBytes = 512 * 1024;
const supported = new Set(["text/html", "application/json", "application/ld+json"]);
const networkError = () => new Error("Cannot read catalogue");
const cache = new Map<string, { until: number; result: Promise<CataloguePreview> }>();

async function download(url: URL): Promise<CataloguePreview> {
  const abort = AbortSignal.timeout(6500);
  // Resolve once, reject disallowed addresses, and use that same address for the TLS connection.
  const addresses = await Promise.race([
    resolve4(url.hostname),
    new Promise<never>((_, reject) => abort.addEventListener("abort", () => reject(networkError()), { once: true })),
  ]);
  if (!addresses.length || addresses.some(a => !isPublicV4(a)) || abort.aborted) throw networkError();
  const ip = addresses[0];
  return new Promise((resolve, reject) => {
    const req = request(url, {
      method: "GET", agent: false, family: 4, signal: abort,
      lookup: (_, __, done) => done(null, ip, 4),
      headers: { Accept: "application/json, application/ld+json, text/html", "Accept-Encoding": "identity", "User-Agent": "SalesPilot-Catalogue-Preview/1.0" },
    }, res => {
      const mime = (res.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
      if (res.statusCode !== 200 || !supported.has(mime) ||
          (res.headers["content-encoding"] && res.headers["content-encoding"] !== "identity") ||
          Number(res.headers["content-length"] || 0) > maxBytes) {
        res.destroy();
        reject(networkError());
        return;
      }
      const pieces: Buffer[] = [];
      let size = 0;
      res.on("error", reject);
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > maxBytes) {
          res.destroy();
          reject(networkError());
        } else pieces.push(chunk);
      });
      res.on("end", () => {
        try {
          const body = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(pieces));
          const today = new Date(Date.now() + 7200000).toISOString().slice(0, 10);
          resolve(extractCatalogue(body, mime, today));
        } catch { reject(networkError()); }
      });
    });
    req.on("error", reject);
    req.end();
  });
}

export function fetchCatalogue(url: URL): Promise<CataloguePreview> {
  const now = Date.now(), key = url.href;
  const memo = cache.get(key);
  if (memo && memo.until > now) return memo.result;
  for (const [entry, value] of cache) if (value.until <= now) cache.delete(entry);
  if (cache.size >= 64) return Promise.reject(networkError());
  const result = download(url);
  cache.set(key, { until: now + 30_000, result });
  return result;
}
