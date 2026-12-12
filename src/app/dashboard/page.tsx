import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AuthenticatedWorkspace from "../../features/gemini-workspace/AuthenticatedWorkspace";
import { INITIAL_AUTOMATIONS } from "../../features/gemini-workspace/data/seed";
import type {
  ActivityItem,
  FollowUp,
  Lead,
  Product,
  Quote,
  UserProfile,
} from "../../features/gemini-workspace/types/crm";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/");

  const { data: membership } = await supabase
    .from("memberships")
    .select("organization_id,role,organizations(id,name)")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return (
      <main className="auth-panel">
        <div className="auth-card">
          <h2>Workspace setup is not complete</h2>
          <p className="subtle">No business workspace was found for this account.</p>
          <a className="primary-btn" href="/">Return to sign in</a>
        </div>
      </main>
    );
  }

  const organization = Array.isArray(membership.organizations)
    ? membership.organizations[0]
    : membership.organizations;
  const organizationId = membership.organization_id;

  const [leadsResult, followUpsResult, activitiesResult, quotesResult, productsResult] =
    await Promise.all([
      supabase.from("leads").select("*").eq("organization_id", organizationId)
        .order("created_at", { ascending: false }).limit(1000),
      supabase.from("follow_ups").select("*,leads(business_name)")
        .eq("organization_id", organizationId).order("due_at", { ascending: true }).limit(500),
      supabase.from("lead_activities").select("*")
        .eq("organization_id", organizationId).order("occurred_at", { ascending: false }).limit(300),
      supabase.from("quotes").select("*,leads(business_name)")
        .eq("organization_id", organizationId).order("created_at", { ascending: false }).limit(500),
      supabase.from("products").select("*")
        .eq("organization_id", organizationId).order("name").limit(500),
    ]);

  const { data: memberships } = await supabase
    .from("memberships")
    .select("user_id")
    .eq("organization_id", organizationId);
  const memberIds = (memberships || []).map((item: any) => item.user_id);
  let memberProfiles: any[] = [];
  if (memberIds.length) {
    const { data } = await supabase
      .from("profiles")
      .select("id,full_name")
      .in("id", memberIds);
    memberProfiles = data || [];
  }
  const ownerNames: Record<string, string> = Object.fromEntries(
    memberProfiles.map((item: any) => [item.id, item.full_name || "Team member"])
  );

  const profile: UserProfile = {
    name: user.user_metadata?.full_name || user.email?.split("@")[0] || "Sales consultant",
    email: user.email || "",
    organizationName: organization?.name || "Your workspace",
    role: membership.role || "member",
    isDemo: false,
  };

  const leads: Lead[] = (leadsResult.data || []).map((row: any) => ({
    ...row,
    temperature: String(row.temperature).toLowerCase() === "hot"
      ? "hot"
      : String(row.temperature).toLowerCase() === "cold"
        ? "cold"
        : "warm",
    status: row.status || "new",
    estimated_value: Number(row.estimated_value || 0),
    source: row.source || "Other",
    owner: ownerNames[row.created_by] || (row.created_by === user.id ? profile.name : "Team member"),
  }));

  const followUps: FollowUp[] = (followUpsResult.data || []).map((row: any) => ({
    ...row,
    business_name: row.leads?.business_name || "Business account",
    owner: ownerNames[row.assigned_to] || ownerNames[row.created_by] || profile.name,
  }));

  const activities: ActivityItem[] = (activitiesResult.data || []).map((row: any) => {
    const rawType = String(row.activity_type || "update").toLowerCase();
    const activityType = (["email", "call", "meeting", "task", "note", "update"].includes(rawType)
      ? rawType
      : "update") as ActivityItem["activity_type"];
    return {
      id: row.id,
      lead_id: row.lead_id,
      activity_type: activityType,
      summary: row.summary || "Activity recorded",
      detail: row.detail || row.summary || "",
      occurred_at: row.occurred_at || row.created_at,
    };
  });

  const quotes: Quote[] = (quotesResult.data || []).map((row: any) => {
    let lineItems = [];
    const storedItems = String(row.notes || "");
    if (storedItems.startsWith("salespilot-line-items:v1:")) {
      try {
        const parsed = JSON.parse(storedItems.slice("salespilot-line-items:v1:".length));
        if (Array.isArray(parsed)) lineItems = parsed;
      } catch {
        lineItems = [];
      }
    }
    return {
      ...row,
      business_name: row.leads?.business_name || "Business account",
      total: Number(row.total || 0),
      line_items: lineItems,
      valid_until: row.valid_until || null,
    };
  });

  const products: Product[] = (productsResult.data || []).map((row: any) => ({
    ...row,
    unit_price: Number(row.unit_price || 0),
    active: row.active !== false,
  }));

  return (
    <AuthenticatedWorkspace
      profile={profile}
      organizationId={organizationId}
      userId={user.id}
      leads={leads}
      followUps={followUps}
      activities={activities}
      quotes={quotes}
      products={products}
      automations={INITIAL_AUTOMATIONS}
    />
  );
}
