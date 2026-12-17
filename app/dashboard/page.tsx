import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import WorkspaceDashboard from "./workspace-dashboard";
export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string }>;
}) {
  const { org: requested } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");
  let query = supabase
    .from("memberships")
    .select("organization_id,role,organizations(id,name,logo_url,logo_path)")
    .eq("user_id", user.id);
  if (requested) query = query.eq("organization_id", requested);
  const { data: membership } = await query
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (!membership)
    return (
      <main className="auth-panel">
        <div className="auth-card">
          <h2>Workspace setup is not complete</h2>
          <p className="subtle">
            No business workspace was found for this account.
          </p>
          <a className="primary-btn" href="/dashboard/pilot">
            My workspaces
          </a>
        </div>
      </main>
    );
  const org = Array.isArray(membership.organizations)
    ? membership.organizations[0]
    : membership.organizations;
  const oid = membership.organization_id;
  const [lr, fr, ar, qr, pr, mr] = await Promise.all([
    supabase
      .from("leads")
      .select("*")
      .eq("organization_id", oid)
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase
      .from("follow_ups")
      .select("*,leads(business_name)")
      .eq("organization_id", oid)
      .order("due_at", { ascending: true })
      .limit(300),
    supabase
      .from("lead_activities")
      .select("*")
      .eq("organization_id", oid)
      .order("occurred_at", { ascending: false })
      .limit(100),
    supabase
      .from("quotes")
      .select("*,leads(business_name)")
      .eq("organization_id", oid)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("products")
      .select("*")
      .eq("organization_id", oid)
      .order("name")
      .limit(500),
    supabase
      .from("memberships")
      .select("user_id,role,created_at")
      .eq("organization_id", oid),
  ]);
  const ids = (mr.data || []).map((m) => m.user_id);
  let prof: any[] = [];
  if (ids.length) {
    const { data } = await supabase
      .from("profiles")
      .select("id,full_name")
      .in("id", ids);
    prof = data || [];
  }
  const team = (mr.data || []).map((m) => ({
    user_id: m.user_id,
    role: m.role,
    created_at: m.created_at,
    full_name: prof.find((p) => p.id === m.user_id)?.full_name || "Team member",
  }));
  return (
    <WorkspaceDashboard
      organizationId={oid}
      organizationName={org?.name || "Your workspace"}
      organizationLogoUrl={org?.logo_url || ""}
      organizationLogoPath={org?.logo_path || ""}
      role={membership.role}
      userId={user.id}
      userName={
        user.user_metadata?.full_name || user.email || "Sales consultant"
      }
      userEmail={user.email || ""}
      leads={lr.data || []}
      followUps={fr.data || []}
      activities={ar.data || []}
      quotes={qr.data || []}
      products={pr.data || []}
      team={team}
    />
  );
}
