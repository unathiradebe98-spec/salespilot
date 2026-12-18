import { createClient } from "@/lib/supabase/server";
import { fetchCatalogue } from "@/lib/package-fetch";
import { configuredCatalogue } from "@/lib/package-source";

export const runtime = "nodejs";
const reply = (payload: object, status = 200) =>
  Response.json(payload, { status, headers: { "Cache-Control": "private, no-store" } });
const error = (message: string, status: number) => reply({ error: message }, status);
async function submission(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) throw new Error("Missing request");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const next = await reader.read();
    if (next.done) break;
    size += next.value.byteLength;
    if (size > 3072) { void reader.cancel().catch(() => {}); throw new Error("Request too large"); }
    chunks.push(next.value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as { organization?: unknown; url?: unknown } | null;
}

function fromThisApp(req: Request) {
  try {
    const origin = new URL(req.headers.get("origin") || "");
    const host = req.headers.get("host");
    const loopback = origin.hostname === "127.0.0.1" || origin.hostname === "localhost";
    return origin.host === host && (origin.protocol === "https:" || (loopback && origin.protocol === "http:"));
  } catch { return false; }
}

export async function POST(req: Request) {
  if (!process.env.SALESPILOT_CATALOGUE_PILOT) return error("Website imports are not enabled.", 404);
  if (!fromThisApp(req) ||
      req.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
    return error("Open SalesPilot and try again.", 403);
  let input: Awaited<ReturnType<typeof submission>>;
  try { input = await submission(req); }
  catch { return error("Enter an approved catalogue link.", 400); }
  if (typeof input?.organization !== "string" || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(input.organization) ||
      typeof input.url !== "string" || input.url.length > 1000)
    return error("Enter an approved catalogue link.", 400);
  try {
    const client = await createClient();
    const { data: { user } } = await client.auth.getUser();
    if (!user) return error("Sign in to preview packages.", 401);
    const { data: membership, error: accessError } = await client.from("memberships").select("role")
      .eq("user_id", user.id).eq("organization_id", input.organization).maybeSingle();
    if (accessError || !membership || !["owner", "admin"].includes(membership.role))
      return error("Only workspace managers can import packages.", 403);
    const approved = configuredCatalogue(process.env.SALESPILOT_CATALOGUE_PILOT, input.organization);
    if (!approved || approved.href !== input.url.trim())
      return error("Use the approved catalogue link for this workspace, or add a product manually.", 422);
    return reply(await fetchCatalogue(approved));
  } catch {
    return error("Couldn't read the catalogue right now. No products were saved. Try again or add them manually.", 502);
  }
}
