import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Pilot from "./pilot";
import { enabledApprovedHome } from "./approved-home-model";
import { configuredCatalogue } from "@/lib/package-source";
import SignOut from "../sign-out";
export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ org?: string; layout?: string }>;
}) {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) redirect("/");
  const { org, layout } = await searchParams;
  const { data, error } = await client
    .from("memberships")
    .select("organization_id,role,organizations(name)")
    .eq("user_id", user.id)
    .order("created_at");
  const spaces = (data || []).map((m) => ({
    id: m.organization_id,
    role: m.role,
    name:
      (Array.isArray(m.organizations) ? m.organizations[0] : m.organizations)
        ?.name || "Workspace",
  }));
  const active = spaces.find((s) => s.id === org) || spaces[0];
  if (error || !active)
    return (
      <main style={{ padding: 32 }}>
        <h1>{error ? "Unable to load workspaces" : "No active workspace"}</h1>
        <p>Retry or ask your manager for an invitation.</p>
        <SignOut />
      </main>
    );
  return (
    <Pilot key={active.id} user={user.id} spaces={spaces} space={active}
      approvedLayout={enabledApprovedHome(process.env.SALESPILOT_APPROVED_LAYOUT_DRAFT, layout)}
      catalogueEnabled={!!configuredCatalogue(process.env.SALESPILOT_CATALOGUE_PILOT, active.id)} />
  );
}
