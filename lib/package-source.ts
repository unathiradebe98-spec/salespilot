import { BlockList, isIP } from "node:net";

export function configuredCatalogue(raw: string | undefined, org: string): URL | null {
  try {
    if (!raw || raw.length > 8192) return null;
    const map = JSON.parse(raw);
    if (!map || Array.isArray(map) || !Object.hasOwn(map, org) || typeof map[org] !== "string") return null;
    const url = new URL(map[org]);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash ||
        url.hostname.endsWith(".") || !/^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/.test(url.hostname)) return null;
    return url;
  } catch { return null; }
}

const denied = new BlockList();
for (const [base, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 3],
] as const) denied.addSubnet(base, bits);
export function isPublicV4(address: string) {
  return isIP(address) === 4 && !denied.check(address, "ipv4");
}
