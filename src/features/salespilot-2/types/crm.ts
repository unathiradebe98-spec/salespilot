export type LeadTemperature = "hot" | "warm" | "cold";

export type StageKey =
  | "new"
  | "contacted"
  | "quoted"
  | "negotiation"
  | "won"
  | "lost";

export type DateRangeKey = "30d" | "month" | "quarter" | "year" | "all";

export type LostReason =
  | "Price"
  | "Timing"
  | "Competitor"
  | "Unresponsive"
  | "Other";

export type SortKey = "created_at" | "estimated_value" | "business_name";
export type SortDir = "asc" | "desc";
export type SavedContactView = "all" | "mine" | "hot_open" | "needs_touch";

export type WorkspaceSection =
  | "Overview"
  | "Contacts"
  | "Companies"
  | "Deals"
  | "Quotations"
  | "Products & services"
  | "Tasks"
  | "Calendar"
  | "E-mails"
  | "Automations"
  | "Reports"
  | "Settings";

export interface Lead {
  id: string;
  business_name: string;
  contact_person: string | null;
  phone: string | null;
  email: string | null;
  business_type: string | null;
  products_needed: string | null;
  temperature: LeadTemperature;
  status: StageKey;
  estimated_value: number;
  source: string;
  notes: string | null;
  owner?: string | null;
  lost_reason?: LostReason | null;
  closed_at?: string | null;
  created_at: string;
}

export interface FollowUp {
  id: string;
  lead_id: string;
  business_name: string;
  title: string;
  notes: string | null;
  owner?: string | null;
  due_at: string;
  completed_at: string | null;
}

export interface ActivityItem {
  id: string;
  lead_id: string;
  activity_type: "email" | "call" | "meeting" | "task" | "update" | "note";
  summary: string;
  detail: string;
  occurred_at: string;
}

export interface QuoteLineItem {
  product_id: string;
  name: string;
  unit_price: number;
  quantity: number;
}

export interface Quote {
  id: string;
  lead_id: string;
  business_name: string;
  quote_number: string;
  status: "draft" | "sent" | "accepted" | "rejected" | "expired";
  total: number;
  line_items?: QuoteLineItem[];
  valid_until: string | null;
  created_at: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string | null;
  category: string | null;
  unit_price: number;
  active: boolean;
}

export interface AutomationRule {
  id: "auto_quote_followup" | "auto_hot_value" | "stale_deal_radar";
  title: string;
  description: string;
  enabled: boolean;
}

export interface UserProfile {
  name: string;
  email: string;
  organizationName: string;
  role: string;
  isDemo: boolean;
}

export interface WorkspacePersistedState {
  workspaceName: string;
  monthlyTarget: number;
  leads: Lead[];
  followUps: FollowUp[];
  activities: ActivityItem[];
  quotes: Quote[];
  products: Product[];
  automations: AutomationRule[];
  recentLeadIds: string[];
  savedView: SavedContactView;
  ownerScope: "all" | "mine";
}

export interface FocusItem {
  id: string;
  kind: "overdue_task" | "today_task" | "stale_hot_lead" | "stale_deal";
  leadId: string;
  followUpId?: string;
  title: string;
  businessName: string;
  subtitle: string;
  value: number;
  staleDays?: number;
}

export interface ToastNotice {
  id: string;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}
