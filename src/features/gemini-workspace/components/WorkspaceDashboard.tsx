import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AnimatePresence, motion } from "motion/react";
import type {
  ActivityItem,
  AutomationRule,
  DateRangeKey,
  FollowUp,
  Lead,
  LeadTemperature,
  LostReason,
  Product,
  Quote,
  QuoteLineItem,
  SavedContactView,
  SortDir,
  SortKey,
  StageKey,
  ToastNotice,
  UserProfile,
  WorkspaceSection,
} from "../types/crm";
import {
  PIPELINE_STAGES,
  STAGE_RANK,
  computeDailyProgress,
  computeFocusQueue,
  computeKpis,
  computeMonthlyWonProgress,
  computeStaleLeadMap,
  computeTopCompanies,
  filterLeads,
  formatShortDate,
  formatZar,
  getExpiringQuotes,
  getInitials,
  leadsToCsv,
  paginateItems,
  sortLeads,
} from "../utils/crm";
import { POPOVER_TRANSITION, TOAST_TRANSITION, VIEW_TRANSITION } from "../utils/motion";
import { AppIcon, type AppIconName } from "./AppIcon";
import { QuoteStatusBadge, StageBadge } from "./Badges";
import { BrandMark } from "./BrandMark";
import {
  LostReasonsChart,
  PipelineFunnelChart,
  SourceDonut,
  TrendChart,
} from "./Charts";
import { CommandPalette } from "./CommandPalette";
import { ContactDrawer } from "./ContactDrawer";
import {
  CsvImportModal,
  FollowUpModal,
  LeadModal,
  LostReasonModal,
  PrintQuoteModal,
  ProductModal,
  QuoteModal,
  ShortcutsModal,
} from "./Modals";
import { PipelineBoard } from "./PipelineBoard";
import { SendEmailModal } from "./SendEmailModal";
import { SmartCombobox, type SmartOption } from "./SmartCombobox";
import { ToastBanner } from "./ToastBanner";
import { toSmartTitleCase } from "../utils/smartInput";

interface WorkspaceDashboardProps {
  profile: UserProfile;
  initialLeads: Lead[];
  initialFollowUps: FollowUp[];
  initialActivities: ActivityItem[];
  initialQuotes: Quote[];
  initialProducts: Product[];
  initialAutomations: AutomationRule[];
  onSignOut: () => void;
  organizationId?: string;
  userId?: string;
}

const NAV_ITEMS: Array<{
  label: WorkspaceSection;
  icon: AppIconName;
  group: "Workspace" | "Engage" | "Manage";
}> = [
  { label: "Overview", icon: "dashboard", group: "Workspace" },
  { label: "Contacts", icon: "contacts", group: "Workspace" },
  { label: "Companies", icon: "companies", group: "Workspace" },
  { label: "Deals", icon: "deals", group: "Workspace" },
  { label: "Quotations", icon: "quotes", group: "Workspace" },
  { label: "Products & services", icon: "products", group: "Workspace" },
  { label: "Tasks", icon: "tasks", group: "Workspace" },
  { label: "Calendar", icon: "calendar", group: "Workspace" },
  { label: "E-mails", icon: "email", group: "Engage" },
  { label: "Automations", icon: "automation", group: "Engage" },
  { label: "Reports", icon: "reports", group: "Manage" },
  { label: "Settings", icon: "settings", group: "Manage" },
];

const SECTION_META: Record<
  WorkspaceSection,
  { title: string; subtitle: string }
> = {
  Overview: {
    title: "Sales overview",
    subtitle: "Today's focus, deal rot alerts, and monthly revenue pacing.",
  },
  Contacts: {
    title: "Contacts",
    subtitle: "Saved views, bulk actions, sorting, and CSV import/export.",
  },
  Companies: {
    title: "Companies",
    subtitle: "Aggregated business accounts and active opportunities.",
  },
  Deals: {
    title: "Deal pipeline",
    subtitle: "Drag deals between stages, spot idle deals, or log notes.",
  },
  Quotations: {
    title: "Quotations",
    subtitle: "Update status to sync deals, revise totals, or print PDFs.",
  },
  "Products & services": {
    title: "Products & services",
    subtitle: "Standard hospitality catalogue pricing and SKU availability.",
  },
  Tasks: {
    title: "Tasks & follow-ups",
    subtitle: "Triage due reminders or batch-reschedule overdue tasks.",
  },
  Calendar: {
    title: "Calendar",
    subtitle: "Two-week schedule of upcoming customer follow-up actions.",
  },
  "E-mails": {
    title: "E-mails",
    subtitle: "1-click outreach templates and logged customer correspondence.",
  },
  Automations: {
    title: "Automations",
    subtitle: "Toggle live workflow rules for quotes, leads, and deal rot.",
  },
  Reports: {
    title: "Sales reports",
    subtitle: "Stage conversion funnel, lost reasons, trend, and sources.",
  },
  Settings: {
    title: "Workspace settings",
    subtitle: "Manage your organisation profile, monthly target, and storage.",
  },
};

const TEMP_SELECT_CLASS: Record<LeadTemperature, string> = {
  hot: "bg-red-50 text-red-700 border-red-200/80",
  warm: "bg-amber-50 text-amber-800 border-amber-200/80",
  cold: "bg-slate-100 text-slate-700 border-slate-200",
};

const EMAIL_TEMPLATES = [
  {
    id: "quote_checkin",
    label: "Quote follow-up",
    subject: "Following up on your hospitality linen quotation",
    body: (name: string, company: string) =>
      `Hi ${name},\n\nI wanted to check in on the quotation we sent over for ${company}. Happy to adjust quantities, thread counts, or delivery timelines if needed.\n\nWarm regards,\nNorthstar Hospitality`,
  },
  {
    id: "sample_review",
    label: "Sample swatch check-in",
    subject: "Checking in on your fabric samples",
    body: (name: string, company: string) =>
      `Hi ${name},\n\nHope the linen & towel samples arrived safely at ${company}. Let me know which GSM / thread count works best for your rooms so I can lock in stock.\n\nWarm regards,\nNorthstar Hospitality`,
  },
  {
    id: "seasonal_restock",
    label: "Seasonal restock",
    subject: "Seasonal linen & towel restock availability",
    body: (name: string, company: string) =>
      `Hi ${name},\n\nAhead of peak occupancy at ${company}, we have fresh stock on 300TC Egyptian cotton sets and 600gsm bath towels ready for dispatch this week.\n\nLet me know if you'd like an updated quote.\n\nWarm regards,\nNorthstar Hospitality`,
  },
];

export function WorkspaceDashboard({
  profile,
  initialLeads,
  initialFollowUps,
  initialActivities,
  initialQuotes,
  initialProducts,
  initialAutomations,
  onSignOut,
  organizationId,
  userId,
}: WorkspaceDashboardProps) {
  const supabase = useMemo(() => createClient(), []);
  const canPersist = Boolean(organizationId && userId && !profile.isDemo);
  const initialState = {
    workspaceName: profile.organizationName,
    monthlyTarget: 150000,
    leads: initialLeads,
    followUps: initialFollowUps,
    activities: initialActivities,
    quotes: initialQuotes,
    products: initialProducts,
    automations: initialAutomations,
    recentLeadIds: [],
    savedView: "all" as SavedContactView,
    ownerScope: "all" as const,
  };

  const [section, setSection] = useState<WorkspaceSection>("Overview");
  const [leads, setLeads] = useState<Lead[]>(initialState.leads);
  const [followUps, setFollowUps] = useState<FollowUp[]>(
    initialState.followUps
  );
  const [activities, setActivities] = useState<ActivityItem[]>(
    initialState.activities
  );
  const [quotes, setQuotes] = useState<Quote[]>(initialState.quotes);
  const [products, setProducts] = useState<Product[]>(initialState.products);
  const [automations, setAutomations] = useState<AutomationRule[]>(
    initialState.automations
  );
  const [recentLeadIds, setRecentLeadIds] = useState<string[]>(
    initialState.recentLeadIds
  );

  const [workspaceName, setWorkspaceName] = useState(initialState.workspaceName);
  const [monthlyTarget, setMonthlyTarget] = useState(initialState.monthlyTarget);
  const [ownerScope, setOwnerScope] = useState<"all" | "mine">(
    initialState.ownerScope
  );
  const [savedView, setSavedView] = useState<SavedContactView>(
    initialState.savedView
  );

  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [tempFilter, setTempFilter] = useState<LeadTemperature | "all">("all");
  const [dateRange, setDateRange] = useState<DateRangeKey>("all");
  const [activityFilter, setActivityFilter] = useState<
    "all" | "email" | "call" | "task" | "note"
  >("all");
  const [sortKey, setSortKey] = useState<SortKey>("created_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const [filterBarOpen, setFilterBarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showAllWon, setShowAllWon] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);

  const [contactPage, setContactPage] = useState(1);
  const [contactPageSize, setContactPageSize] = useState(10);
  const [quotesPage, setQuotesPage] = useState(1);
  const [tasksPage, setTasksPage] = useState(1);
  const [companiesPage, setCompaniesPage] = useState(1);
  const [productsPage, setProductsPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [highlightedIdx, setHighlightedIdx] = useState<number>(-1);

  const [modal, setModal] = useState<
    "lead" | "followup" | "quote" | "product" | "csv_import" | null
  >(null);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [revisingQuote, setRevisingQuote] = useState<Quote | null>(null);
  const [printingQuote, setPrintingQuote] = useState<Quote | null>(null);
  const [defaultModalLeadId, setDefaultModalLeadId] = useState<
    string | undefined
  >(undefined);
  const [drawerLeadId, setDrawerLeadId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [pendingLostLead, setPendingLostLead] = useState<Lead | null>(null);
  const [sendingEmailModalLead, setSendingEmailModalLead] = useState<Lead | null>(
    null
  );

  const [outreachLeadId, setOutreachLeadId] = useState(
    initialState.leads[1]?.id || initialState.leads[0]?.id || ""
  );
  const [outreachLeadQuery, setOutreachLeadQuery] = useState(
    initialState.leads[1]?.business_name || initialState.leads[0]?.business_name || ""
  );
  const [outreachTemplateId, setOutreachTemplateId] = useState(
    EMAIL_TEMPLATES[0].id
  );

  const [toast, setToast] = useState<ToastNotice | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!alertsOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAlertsOpen(false);
    };
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onEsc);
    };
  }, [alertsOpen]);

  function showToast(message: string, onUndo?: () => void, undoLabel = "Undo") {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: String(Date.now()), message, onUndo, undoLabel });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 5200);
  }

  function openDrawer(leadId: string) {
    setDrawerLeadId(leadId);
    setRecentLeadIds((prev) =>
      [leadId, ...prev.filter((id) => id !== leadId)].slice(0, 5)
    );
  }

  const autoQuoteFollowUp =
    automations.find((a) => a.id === "auto_quote_followup")?.enabled ?? true;
  const autoHotValue =
    automations.find((a) => a.id === "auto_hot_value")?.enabled ?? true;
  const staleRadarEnabled =
    automations.find((a) => a.id === "stale_deal_radar")?.enabled ?? true;

  const staleMap = useMemo(
    () =>
      staleRadarEnabled
        ? computeStaleLeadMap(leads, followUps, activities)
        : new Map<string, number>(),
    [leads, followUps, activities, staleRadarEnabled]
  );

  const staleIdSet = useMemo(
    () => new Set(staleMap.keys()),
    [staleMap]
  );

  const scopedLeads = useMemo(() => {
    const base = filterLeads(leads, {
      search: deferredSearch,
      temperature: tempFilter,
      dateRange,
      ownerName: profile.name,
      onlyMine: ownerScope === "mine",
      savedView: section === "Contacts" ? savedView : "all",
      staleIds: staleIdSet,
    });
    return sortLeads(base, sortKey, sortDir);
  }, [
    leads,
    deferredSearch,
    tempFilter,
    dateRange,
    profile.name,
    ownerScope,
    section,
    savedView,
    staleIdSet,
    sortKey,
    sortDir,
  ]);

  const dashboardLeads = useMemo(
    () =>
      filterLeads(leads, {
        search: deferredSearch,
        temperature: tempFilter,
        dateRange,
        ownerName: profile.name,
        onlyMine: ownerScope === "mine",
      }),
    [leads, deferredSearch, tempFilter, dateRange, profile.name, ownerScope]
  );

  const paginatedContacts = useMemo(
    () => paginateItems(scopedLeads, contactPage, contactPageSize),
    [scopedLeads, contactPage, contactPageSize]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (
        paletteOpen ||
        modal ||
        drawerLeadId ||
        pendingLostLead ||
        printingQuote
      ) {
        return;
      }

      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.tagName === "SELECT" ||
          active.isContentEditable)
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === "c") {
        e.preventDefault();
        setEditingLead(null);
        setDefaultModalLeadId(undefined);
        setModal("lead");
      } else if (key === "t") {
        e.preventDefault();
        setDefaultModalLeadId(undefined);
        setModal("followup");
      } else if (key === "q") {
        e.preventDefault();
        setRevisingQuote(null);
        setDefaultModalLeadId(undefined);
        setModal("quote");
      } else if (section === "Contacts" && paginatedContacts.pageItems.length) {
        if (key === "j") {
          e.preventDefault();
          setHighlightedIdx((i) =>
            Math.min(paginatedContacts.pageItems.length - 1, i + 1)
          );
        } else if (key === "k") {
          e.preventDefault();
          setHighlightedIdx((i) => Math.max(0, i - 1));
        } else if (
          e.key === "Enter" &&
          highlightedIdx >= 0 &&
          paginatedContacts.pageItems[highlightedIdx]
        ) {
          e.preventDefault();
          openDrawer(paginatedContacts.pageItems[highlightedIdx].id);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    paletteOpen,
    modal,
    drawerLeadId,
    pendingLostLead,
    printingQuote,
    section,
    paginatedContacts.pageItems,
    highlightedIdx,
  ]);

  useEffect(() => {
    setContactPage(1);
    setHighlightedIdx(-1);
  }, [
    deferredSearch,
    tempFilter,
    dateRange,
    contactPageSize,
    savedView,
    ownerScope,
  ]);

  useEffect(() => {
    setQuotesPage(1);
    setTasksPage(1);
    setCompaniesPage(1);
    setProductsPage(1);
  }, [deferredSearch]);

  const kpis = useMemo(
    () => computeKpis(dashboardLeads, followUps),
    [dashboardLeads, followUps]
  );

  const monthlyWon = useMemo(
    () => computeMonthlyWonProgress(dashboardLeads, monthlyTarget),
    [dashboardLeads, monthlyTarget]
  );

  const focusQueue = useMemo(
    () =>
      computeFocusQueue(
        dashboardLeads,
        followUps,
        new Date(),
        4,
        activities,
        staleRadarEnabled
      ),
    [dashboardLeads, followUps, activities, staleRadarEnabled]
  );

  const dailyProgress = useMemo(
    () => computeDailyProgress(followUps),
    [followUps]
  );

  const expiringQuotes = useMemo(() => getExpiringQuotes(quotes), [quotes]);

  const overdueTasks = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return followUps.filter(
      (f) => !f.completed_at && new Date(f.due_at).getTime() < startOfToday.getTime()
    );
  }, [followUps]);

  const urgentCount = overdueTasks.length + expiringQuotes.length;

  const topCompanies = useMemo(
    () => computeTopCompanies(dashboardLeads, 5),
    [dashboardLeads]
  );
  const maxCompanyValue = Math.max(1, ...topCompanies.map((c) => c.value));

  const activeLeads = useMemo(
    () => leads.filter((l) => l.status !== "won" && l.status !== "lost"),
    [leads]
  );

  const drawerLead = useMemo(
    () => leads.find((l) => l.id === drawerLeadId) || null,
    [leads, drawerLeadId]
  );

  const visibleActivities = useMemo(
    () =>
      activities
        .filter(
          (a) => activityFilter === "all" || a.activity_type === activityFilter
        )
        .slice(0, 5),
    [activities, activityFilter]
  );

  const filteredQuotes = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return quotes;
    return quotes.filter(
      (item) =>
        item.quote_number.toLowerCase().includes(q) ||
        item.business_name.toLowerCase().includes(q)
    );
  }, [quotes, deferredSearch]);

  const paginatedQuotes = useMemo(
    () => paginateItems(filteredQuotes, quotesPage, 10),
    [filteredQuotes, quotesPage]
  );

  const paginatedTasks = useMemo(
    () => paginateItems(followUps, tasksPage, 10),
    [followUps, tasksPage]
  );

  const filteredProducts = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.sku || "").toLowerCase().includes(q) ||
        (item.category || "").toLowerCase().includes(q)
    );
  }, [products, deferredSearch]);

  const paginatedProducts = useMemo(
    () => paginateItems(filteredProducts, productsPage, 10),
    [filteredProducts, productsPage]
  );

  const companyAccounts = useMemo(() => {
    const map = new Map<
      string,
      {
        leadId: string;
        business_name: string;
        business_type: string;
        contact_person: string;
        contact_detail: string;
        openDeals: number;
        totalValue: number;
      }
    >();
    dashboardLeads.forEach((l) => {
      const existing = map.get(l.business_name);
      const isOpen = l.status !== "won" && l.status !== "lost";
      if (!existing) {
        map.set(l.business_name, {
          leadId: l.id,
          business_name: l.business_name,
          business_type: l.business_type || "—",
          contact_person: l.contact_person || "—",
          contact_detail: l.email || l.phone || "No contact details",
          openDeals: isOpen ? 1 : 0,
          totalValue: Number(l.estimated_value || 0),
        });
      } else {
        existing.openDeals += isOpen ? 1 : 0;
        existing.totalValue += Number(l.estimated_value || 0);
      }
    });
    return Array.from(map.values()).sort((a, b) => b.totalValue - a.totalValue);
  }, [dashboardLeads]);

  const paginatedCompanies = useMemo(
    () => paginateItems(companyAccounts, companiesPage, 10),
    [companyAccounts, companiesPage]
  );

  async function addActivity(
    leadId: string,
    activityType: ActivityItem["activity_type"],
    summary: string,
    detail: string
  ) {
    const occurredAt = new Date().toISOString();
    let saved: any = null;
    if (canPersist) {
      const { data, error } = await supabase
        .from("lead_activities")
        .insert({
          organization_id: organizationId,
          lead_id: leadId,
          user_id: userId,
          activity_type: activityType,
          summary,
        })
        .select("*")
        .single();
      if (error) {
        showToast(`Activity could not be saved: ${error.message}`);
        return;
      }
      saved = data;
    }
    setActivities((prev) => [
      {
        id: saved?.id || `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        lead_id: leadId,
        activity_type: activityType,
        summary,
        detail,
        occurred_at: saved?.occurred_at || occurredAt,
      },
      ...prev,
    ]);
  }

    function handleCopyText(label: string, value: string) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    showToast(`${label} copied: ${value}`);
  }

  async function handleSaveLead(payload: Omit<Lead, "id" | "created_at">) {
    const closedAt =
      payload.status === "won"
        ? editingLead?.closed_at || new Date().toISOString()
        : null;
    const autoTemp: LeadTemperature =
      !editingLead && autoHotValue && payload.estimated_value >= 25000
        ? "hot"
        : payload.temperature;
    const dbPayload = {
      business_name: payload.business_name,
      contact_person: payload.contact_person,
      phone: payload.phone,
      email: payload.email,
      business_type: payload.business_type,
      products_needed: payload.products_needed,
      temperature: autoTemp,
      status: payload.status,
      estimated_value: payload.estimated_value,
      source: payload.source,
      notes: payload.notes,
      updated_at: new Date().toISOString(),
    };

    try {
      let saved: any;
      if (canPersist && editingLead) {
        const { data, error } = await supabase
          .from("leads")
          .update(dbPayload)
          .eq("id", editingLead.id)
          .eq("organization_id", organizationId)
          .select("*")
          .single();
        if (error) throw error;
        saved = data;
      } else if (canPersist) {
        const { data, error } = await supabase
          .from("leads")
          .insert({
            ...dbPayload,
            organization_id: organizationId,
            created_by: userId,
          })
          .select("*")
          .single();
        if (error) throw error;
        saved = data;
      } else {
        saved = {
          ...payload,
          temperature: autoTemp,
          id: editingLead?.id || `lead-${Date.now()}`,
          created_at: editingLead?.created_at || new Date().toISOString(),
        };
      }

      if (editingLead) {
        setLeads((prev) =>
          prev.map((l) =>
            l.id === editingLead.id
              ? { ...l, ...saved, owner: profile.name, closed_at: closedAt || undefined }
              : l
          )
        );
        await addActivity(
          editingLead.id,
          "update",
          `Updated contact ${payload.business_name}`,
          `Estimated value ${formatZar(payload.estimated_value)}`
        );
        showToast(`Updated ${payload.business_name}.`);
      } else {
        const created: Lead = {
          ...saved,
          owner: profile.name,
          closed_at: closedAt || undefined,
        };
        setLeads((prev) => [created, ...prev]);
        await addActivity(
          created.id,
          "update",
          `Added new contact ${created.business_name}`,
          `Stage: ${PIPELINE_STAGES.find((stage) => stage.key === created.status)?.label || "New lead"}`
        );
        showToast(
          autoTemp === "hot" && payload.temperature !== "hot"
            ? `Added ${created.business_name} (auto-flagged Hot >= R 25k).`
            : `Added ${created.business_name} to the pipeline.`
        );
      }
      setModal(null);
      setEditingLead(null);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Unable to save this contact.");
    }
  }

    async function handleImportCsv(rows: Omit<Lead, "id" | "created_at">[]) {
    const nowIso = new Date().toISOString();
    const prepared = rows.map((row) => ({
      ...row,
      temperature:
        autoHotValue && row.estimated_value >= 25000 ? "hot" : row.temperature,
    }));
    try {
      let createdLeads: Lead[];
      if (canPersist) {
        const { data, error } = await supabase
          .from("leads")
          .insert(
            prepared.map((row) => ({
              ...row,
              organization_id: organizationId,
              created_by: userId,
            }))
          )
          .select("*");
        if (error) throw error;
        createdLeads = (data || []).map((row: any) => ({
          ...row,
          owner: profile.name,
        }));
      } else {
        createdLeads = prepared.map((row, index) => ({
          ...row,
          id: `lead-csv-${Date.now()}-${index}`,
          created_at: nowIso,
        }));
      }
      setLeads((prev) => [...createdLeads, ...prev]);
      setModal(null);
      showToast(`Imported ${createdLeads.length} contacts from CSV.`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "CSV import failed.");
    }
  }

    function handleExportCsv(targetLeads: Lead[]) {
    const csv = leadsToCsv(targetLeads);
    try {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `salespilot-contacts-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // Fallback for restricted download environments
    }
    showToast(`Exported ${targetLeads.length} contacts to CSV.`);
  }

  async function handleUpdateLeadFields(
    leadId: string,
    patch: Partial<Lead>,
    summary?: string
  ) {
    const existing = leads.find((lead) => lead.id === leadId);
    if (!existing) return;
    const dbPatch: Record<string, any> = { updated_at: new Date().toISOString() };
    for (const [key, value] of Object.entries(patch)) {
      if (!["id", "created_at", "owner", "lost_reason", "closed_at"].includes(key)) {
        dbPatch[key] = value;
      }
    }
    try {
      let saved = { ...existing, ...patch };
      if (canPersist) {
        const { data, error } = await supabase
          .from("leads")
          .update(dbPatch)
          .eq("id", leadId)
          .eq("organization_id", organizationId)
          .select("*")
          .single();
        if (error) throw error;
        saved = { ...data, owner: existing.owner, lost_reason: existing.lost_reason };
      }
      setLeads((prev) => prev.map((lead) => lead.id === leadId ? saved : lead));
      if (summary) await addActivity(leadId, "update", summary, existing.business_name);
      showToast(summary || `Updated ${existing.business_name}.`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not update this lead.");
    }
  }

    async function handleBulkUpdate(patch: Partial<Lead>, label: string) {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    const dbPatch: Record<string, any> = { updated_at: new Date().toISOString() };
    for (const [key, value] of Object.entries(patch)) {
      if (!["id", "created_at", "owner", "lost_reason", "closed_at"].includes(key)) {
        dbPatch[key] = value;
      }
    }
    try {
      if (canPersist) {
        const { error } = await supabase
          .from("leads")
          .update(dbPatch)
          .eq("organization_id", organizationId)
          .in("id", ids);
        if (error) throw error;
      }
      setLeads((prev) =>
        prev.map((lead) => ids.includes(lead.id) ? { ...lead, ...patch } : lead)
      );
      setSelectedIds(new Set());
      showToast(`Updated ${ids.length} contacts (${label}).`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Bulk update failed.");
    }
  }

    async function applyStageMove(
    lead: Lead,
    nextStage: StageKey,
    lostReason?: LostReason
  ) {
    const closedAt = nextStage === "won" ? new Date().toISOString() : null;
    try {
      if (canPersist) {
        const { error } = await supabase
          .from("leads")
          .update({
            status: nextStage,
            updated_at: new Date().toISOString(),
          })
          .eq("id", lead.id)
          .eq("organization_id", organizationId);
        if (error) throw error;
      }
      setLeads((prev) =>
        prev.map((item) =>
          item.id === lead.id
            ? {
                ...item,
                status: nextStage,
                closed_at: closedAt || item.closed_at,
                lost_reason: nextStage === "lost" ? lostReason : undefined,
              }
            : item
        )
      );
      const label =
        PIPELINE_STAGES.find((stage) => stage.key === nextStage)?.label || "Lost";
      await addActivity(
        lead.id,
        "update",
        `Moved ${lead.business_name} to ${label}`,
        lostReason
          ? `Reason: ${lostReason} · ${formatZar(lead.estimated_value)}`
          : formatZar(lead.estimated_value)
      );
      showToast(
        nextStage === "won"
          ? `Won ${lead.business_name}! +${formatZar(lead.estimated_value)} added to this month.`
          : lostReason
            ? `${lead.business_name} marked Lost (${lostReason}).`
            : `${lead.business_name} moved to ${label}.`
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not update deal stage.");
    }
  }

    function handleMoveStage(lead: Lead, nextStage: StageKey) {
    if (nextStage === lead.status) return;
    if (nextStage === "lost") {
      setPendingLostLead(lead);
      return;
    }
    applyStageMove(lead, nextStage);
  }

  async function handleSaveTask(payload: {
    lead_id: string;
    business_name: string;
    title: string;
    due_at: string;
    notes: string | null;
  }) {
    try {
      let created: FollowUp;
      if (canPersist) {
        const { data, error } = await supabase
          .from("follow_ups")
          .insert({
            organization_id: organizationId,
            lead_id: payload.lead_id,
            title: payload.title,
            notes: payload.notes,
            due_at: payload.due_at,
            created_by: userId,
            assigned_to: userId,
          })
          .select("*,leads(business_name)")
          .single();
        if (error) throw error;
        created = {
          ...data,
          business_name: data.leads?.business_name || payload.business_name,
          owner: profile.name,
        };
      } else {
        created = {
          id: `task-${Date.now()}`,
          ...payload,
          owner: profile.name,
          completed_at: null,
        };
      }
      setFollowUps((prev) =>
        [...prev, created].sort(
          (a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime()
        )
      );
      await addActivity(
        payload.lead_id,
        "task",
        `Scheduled follow-up: ${payload.title}`,
        payload.business_name
      );
      setModal(null);
      setDefaultModalLeadId(undefined);
      showToast("Follow-up reminder scheduled.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Unable to create reminder.");
    }
  }

    async function handleCompleteTask(task: FollowUp) {
    const completedAt = new Date().toISOString();
    try {
      if (canPersist) {
        const { error } = await supabase
          .from("follow_ups")
          .update({ completed_at: completedAt, updated_at: completedAt })
          .eq("id", task.id)
          .eq("organization_id", organizationId);
        if (error) throw error;
      }
      setFollowUps((prev) =>
        prev.map((item) =>
          item.id === task.id ? { ...item, completed_at: completedAt } : item
        )
      );
      await addActivity(
        task.lead_id,
        "task",
        `Completed task: ${task.title}`,
        task.business_name
      );
      showToast(`Completed "${task.title}".`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not complete task.");
    }
  }

    async function handleSnoozeTask(task: FollowUp, days: number) {
    const baseMs = Math.max(Date.now(), new Date(task.due_at).getTime());
    const nextDate = new Date(baseMs);
    nextDate.setDate(nextDate.getDate() + days);
    const nextIso = nextDate.toISOString();
    try {
      if (canPersist) {
        const { error } = await supabase
          .from("follow_ups")
          .update({ due_at: nextIso, updated_at: new Date().toISOString() })
          .eq("id", task.id)
          .eq("organization_id", organizationId);
        if (error) throw error;
      }
      setFollowUps((prev) =>
        prev
          .map((item) => item.id === task.id ? { ...item, due_at: nextIso } : item)
          .sort((a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime())
      );
      showToast(`Snoozed "${task.title}" by ${days === 7 ? "1 week" : `${days}d`}.`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not snooze task.");
    }
  }

    async function handleBulkRescheduleOverdue() {
    if (overdueTasks.length === 0) return;
    const ids = overdueTasks.map((task) => task.id);
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + 2);
    targetDate.setHours(9, 0, 0, 0);
    const targetIso = targetDate.toISOString();
    try {
      if (canPersist) {
        const { error } = await supabase
          .from("follow_ups")
          .update({ due_at: targetIso, updated_at: new Date().toISOString() })
          .eq("organization_id", organizationId)
          .in("id", ids);
        if (error) throw error;
      }
      setFollowUps((prev) =>
        prev
          .map((item) => ids.includes(item.id) ? { ...item, due_at: targetIso } : item)
          .sort((a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime())
      );
      showToast(`Rescheduled ${ids.length} overdue ${ids.length === 1 ? "task" : "tasks"} (+2d).`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not reschedule tasks.");
    }
  }

    async function handleLogQuickActivity(
    leadId: string,
    kind: "call" | "note" | "email",
    text: string
  ) {
    const lead = leads.find((item) => item.id === leadId);
    const name = lead?.business_name || "Account";
    await addActivity(
      leadId,
      kind,
      kind === "call"
        ? `Logged call with ${name}`
        : kind === "email"
          ? `Logged email for ${name}`
          : `Added note on ${name}`,
      text
    );
    showToast(
      kind === "call"
        ? `Call logged for ${name}.`
        : kind === "email"
          ? `Email activity logged for ${name}.`
          : `Note saved on ${name}.`
    );
  }

    function syncDealFromQuote(quote: {
    lead_id: string;
    business_name: string;
    quote_number: string;
    status: Quote["status"];
    total: number;
  }) {
    const linked = leads.find((l) => l.id === quote.lead_id);
    if (!linked) return;

    if (quote.status === "sent") {
      if (STAGE_RANK[linked.status] < STAGE_RANK.quoted) {
        setLeads((prev) =>
          prev.map((l) =>
            l.id === linked.id
              ? { ...l, status: "quoted", estimated_value: quote.total }
              : l
          )
        );
      } else {
        setLeads((prev) =>
          prev.map((l) =>
            l.id === linked.id ? { ...l, estimated_value: quote.total } : l
          )
        );
      }

      if (autoQuoteFollowUp) {
        const due = new Date();
        due.setDate(due.getDate() + 3);
        due.setHours(9, 0, 0, 0);
        setFollowUps((prev) =>
          [
            ...prev,
            {
              id: `task-auto-${Date.now()}`,
              lead_id: linked.id,
              business_name: linked.business_name,
              title: `Follow up on quotation ${quote.quote_number}`,
              notes: "Auto-scheduled by Quote Sent automation rule.",
              owner: profile.name,
              due_at: due.toISOString(),
              completed_at: null,
            },
          ].sort(
            (a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime()
          )
        );
      }
    } else if (quote.status === "accepted") {
      setLeads((prev) =>
        prev.map((l) =>
          l.id === linked.id
            ? {
                ...l,
                status: "won",
                estimated_value: quote.total,
                closed_at: l.closed_at || new Date().toISOString(),
              }
            : l
        )
      );
    }
  }

  async function handleSaveQuote(payload: {
    quote_number: string;
    lead_id: string;
    business_name: string;
    total: number;
    line_items: QuoteLineItem[];
    valid_until: string | null;
    status: Quote["status"];
  }) {
    try {
      let created: Quote;
      if (canPersist) {
        const { data, error } = await supabase
          .from("quotes")
          .insert({
            organization_id: organizationId,
            lead_id: payload.lead_id,
            quote_number: payload.quote_number,
            status: payload.status,
            subtotal: payload.total,
            total: payload.total,
            tax: 0,
            valid_until: payload.valid_until,
            notes: payload.line_items.length
              ? `${payload.line_items.length} line items: ${payload.line_items.map((item) => `${item.name} x${item.quantity}`).join(", ")}`
              : null,
            created_by: userId,
          })
          .select("*,leads(business_name)")
          .single();
        if (error) throw error;
        created = {
          ...data,
          business_name: data.leads?.business_name || payload.business_name,
          line_items: payload.line_items,
        };
      } else {
        created = {
          id: `q-${Date.now()}`,
          ...payload,
          created_at: new Date().toISOString(),
        };
      }
      setQuotes((prev) => [created, ...prev]);
      await addActivity(
        payload.lead_id,
        "email",
        `Created quotation ${payload.quote_number} for ${payload.business_name}`,
        payload.line_items.length > 0
          ? `${payload.line_items.length} catalogue items · ${formatZar(payload.total)}`
          : formatZar(payload.total)
      );
      if (payload.status === "sent" || payload.status === "accepted") {
        const linked = leads.find((lead) => lead.id === payload.lead_id);
        if (linked) {
          const update: Partial<Lead> & { updated_at: string } =
            payload.status === "accepted"
              ? { status: "won", estimated_value: payload.total, updated_at: new Date().toISOString() }
              : { status: STAGE_RANK[linked.status] < STAGE_RANK.quoted ? "quoted" : linked.status, estimated_value: payload.total, updated_at: new Date().toISOString() };
          if (canPersist) {
            const { error } = await supabase.from("leads").update(update).eq("id", linked.id).eq("organization_id", organizationId);
            if (error) throw error;
          }
          setLeads((prev) => prev.map((lead) => lead.id === linked.id ? { ...lead, ...update } : lead));
          if (payload.status === "sent" && autoQuoteFollowUp) {
            const due = new Date();
            due.setDate(due.getDate() + 3);
            due.setHours(9, 0, 0, 0);
            const taskPayload = {
              organization_id: organizationId,
              lead_id: linked.id,
              title: `Follow up on quotation ${payload.quote_number}`,
              notes: "Auto-scheduled by Quote Sent automation rule.",
              due_at: due.toISOString(),
              created_by: userId,
              assigned_to: userId,
            };
            let task: any = {
              id: `task-auto-${Date.now()}`,
              lead_id: linked.id,
              business_name: linked.business_name,
              title: taskPayload.title,
              notes: taskPayload.notes,
              due_at: taskPayload.due_at,
              completed_at: null,
              owner: profile.name,
            };
            if (canPersist) {
              const { data, error } = await supabase.from("follow_ups").insert(taskPayload).select("*,leads(business_name)").single();
              if (error) throw error;
              task = { ...data, business_name: data.leads?.business_name || linked.business_name, owner: profile.name };
            }
            setFollowUps((prev) => [...prev, task].sort((a,b) => new Date(a.due_at).getTime()-new Date(b.due_at).getTime()));
          }
        }
      }
      setModal(null);
      setRevisingQuote(null);
      setDefaultModalLeadId(undefined);
      showToast(`Quotation ${payload.quote_number} saved.`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not save quotation.");
    }
  }

    async function handleUpdateQuoteStatus(quote: Quote, nextStatus: Quote["status"]) {
    if (quote.status === nextStatus) return;
    try {
      if (canPersist) {
        const { error } = await supabase
          .from("quotes")
          .update({ status: nextStatus })
          .eq("id", quote.id)
          .eq("organization_id", organizationId);
        if (error) throw error;
      }
      setQuotes((prev) =>
        prev.map((item) => item.id === quote.id ? { ...item, status: nextStatus } : item)
      );
      const linked = leads.find((lead) => lead.id === quote.lead_id);
      if (linked && (nextStatus === "accepted" || nextStatus === "sent")) {
        const patch: Partial<Lead> & { updated_at: string } =
          nextStatus === "accepted"
            ? { status: "won", estimated_value: quote.total, updated_at: new Date().toISOString() }
            : { status: STAGE_RANK[linked.status] < STAGE_RANK.quoted ? "quoted" : linked.status, estimated_value: quote.total, updated_at: new Date().toISOString() };
        if (canPersist) {
          const { error } = await supabase.from("leads").update(patch).eq("id", linked.id).eq("organization_id", organizationId);
          if (error) throw error;
        }
        setLeads((prev) => prev.map((lead) => lead.id === linked.id ? { ...lead, ...patch } : lead));
      }
      showToast(`Quotation ${quote.quote_number} marked ${nextStatus}.`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not update quotation status.");
    }
  }

    async function handleSendEmailAction(subject: string, body: string) {
    if (!outreachLead) return;
    const leadId = outreachLead.id;
    await addActivity(
      leadId,
      "email",
      `Prepared email: "${subject}"`,
      body
    );
    setSendingEmailModalLead(null);
    showToast(`Email activity logged for ${outreachLead.business_name}. This workspace does not send email directly yet.`);
  }

    async function handleSaveProduct(payload: Omit<Product, "id" | "active">) {
    try {
      let created: Product;
      if (canPersist) {
        const { data, error } = await supabase
          .from("products")
          .insert({
            organization_id: organizationId,
            name: payload.name,
            sku: payload.sku,
            category: payload.category,
            unit_price: payload.unit_price,
            active: true,
          })
          .select("*")
          .single();
        if (error) throw error;
        created = data;
      } else {
        created = {
          id: `prod-${Date.now()}`,
          ...payload,
          active: true,
        };
      }
      setProducts((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
      );
      setModal(null);
      showToast(`Added ${payload.name} to catalogue.`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not save product.");
    }
  }

    function handleToggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "business_name" ? "asc" : "desc");
    }
  }

  function renderPaginationBar(
    totalCount: number,
    currentPage: number,
    totalPages: number,
    onPageChange: (p: number) => void,
    pageSize = 10,
    onPageSizeChange?: (size: number) => void
  ) {
    if (totalCount === 0) return null;
    const start = (currentPage - 1) * pageSize + 1;
    const end = Math.min(totalCount, currentPage * pageSize);

    return (
      <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/40 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
        <div className="flex items-center gap-3">
          <span className="tabular-nums">
            Showing {start}–{end} of {totalCount}
          </span>
          {onPageSizeChange && (
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 cursor-pointer"
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
          >
            Previous
          </button>
          <span className="px-2 font-medium tabular-nums">
            Page {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>
    );
  }

  const meta = SECTION_META[section];
  const allPageIdsSelected =
    paginatedContacts.pageItems.length > 0 &&
    paginatedContacts.pageItems.every((l) => selectedIds.has(l.id));

  const outreachLead =
    leads.find((l) => l.id === outreachLeadId) || leads[0] || null;
  const activeTemplate =
    EMAIL_TEMPLATES.find((t) => t.id === outreachTemplateId) ||
    EMAIL_TEMPLATES[0];
  const outreachBody = outreachLead
    ? activeTemplate.body(
        outreachLead.contact_person || "there",
        outreachLead.business_name
      )
    : "";

  return (
    <div
      className={`min-h-screen grid grid-cols-1 transition-[grid-template-columns] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        collapsed
          ? "md:grid-cols-[80px_minmax(0,1fr)]"
          : "md:grid-cols-[260px_minmax(0,1fr)]"
      } bg-slate-50`}
    >
      {/* Sidebar */}
      <aside className="bg-white border-b md:border-b-0 md:border-r border-slate-200 md:sticky md:top-0 md:h-screen flex flex-col px-4 py-4 md:py-6 z-20">
        <div
          className={`flex items-center justify-between gap-3 px-2 md:pb-6 ${
            collapsed ? "md:justify-center md:px-0" : ""
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark size={36} />
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-display text-base font-bold text-slate-900 truncate">
                  SalesPilot
                </div>
                <div className="text-[11px] font-medium text-slate-500 truncate">
                  {workspaceName}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-expanded={mobileNavOpen}
            aria-label={
              mobileNavOpen ? "Close navigation menu" : "Open navigation menu"
            }
            className="md:hidden h-9 w-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <AppIcon name={mobileNavOpen ? "close" : "menu"} size={18} />
          </button>
        </div>

        <div
          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            mobileNavOpen
              ? "grid-rows-[1fr] opacity-100 pt-4 mt-4 border-t border-slate-100"
              : "grid-rows-[0fr] opacity-0 invisible md:visible pointer-events-none md:pointer-events-auto"
          } md:grid-rows-[1fr] md:opacity-100 md:pt-0 md:mt-0 md:border-t-0 md:block flex-1 md:overflow-y-auto`}
        >
          <div className="min-h-0 overflow-hidden md:overflow-visible space-y-5 md:space-y-6">
          {(["Workspace", "Engage", "Manage"] as const).map((group) => (
            <div key={group} className="space-y-1.5">
              {!collapsed && (
                <div className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {group}
                </div>
              )}
              <nav
                aria-label={group}
                className="grid grid-cols-2 sm:grid-cols-3 md:flex md:flex-col gap-1"
              >
                {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                  const active = section === item.label;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setSection(item.label);
                        setMobileNavOpen(false);
                      }}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        collapsed ? "md:justify-center md:px-2" : ""
                      } ${
                        active
                          ? "bg-blue-50 text-blue-700 font-semibold"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <AppIcon
                        name={item.icon}
                        size={18}
                        className={active ? "text-blue-600" : "text-slate-500"}
                      />
                      {!collapsed && <span>{item.label}</span>}
                    </button>
                  );
                })}
              </nav>
            </div>
          ))}

          <div className="md:hidden pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500 truncate">
              {profile.name} · {profile.role}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              {profile.isDemo ? "Exit demo" : "Sign out"}
            </button>
          </div>
          </div>
        </div>

        <div className="hidden md:block pt-5 mt-5 border-t border-slate-200 space-y-3">
          {!collapsed && (
            <div className="flex items-center gap-3 px-2">
              <div className="h-9 w-9 rounded-full bg-blue-50 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
                {getInitials(profile.name)}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 truncate">
                  {profile.name}
                </div>
                <div className="text-xs text-slate-500 truncate">
                  {profile.role} · {profile.isDemo ? "Demo" : "Active"}
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSignOut}
              className={`flex-1 flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer ${
                collapsed ? "px-2" : ""
              }`}
              title="Sign out"
              aria-label="Sign out"
            >
              <AppIcon name="logout" size={15} />
              {!collapsed && (
                <span>{profile.isDemo ? "Exit demo" : "Sign out"}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="h-9 w-9 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <AppIcon name={collapsed ? "expand" : "collapse"} size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-20 h-[72px] bg-white/95 backdrop-blur-xs border-b border-slate-200 px-5 sm:px-8 flex items-center justify-between gap-4 sm:gap-6">
          <div className="flex items-center gap-3 flex-1 max-w-lg rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 h-10 focus-within:bg-white focus-within:border-blue-500">
            <AppIcon name="search" size={16} className="text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (
                  e.target.value &&
                  section !== "Contacts" &&
                  section !== "Companies" &&
                  section !== "Quotations" &&
                  section !== "Products & services"
                ) {
                  setSection("Contacts");
                }
              }}
              placeholder="Search contacts, companies, deals..."
              aria-label="Global search"
              className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              title="Open quick command palette (⌘K)"
              aria-label="Open command palette"
              className="inline-flex items-center rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 hover:border-blue-300 hover:text-blue-700 shrink-0 cursor-pointer"
            >
              ⌘K
            </button>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingLead(null);
                setDefaultModalLeadId(undefined);
                setModal("lead");
              }}
              title="Add contact (Shortcut: C)"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <AppIcon name="add" size={16} />
              <span className="hidden sm:inline">Add contact</span>
            </button>

            {/* Actionable Bell Popover */}
            <div ref={bellRef} className="relative">
              <button
                type="button"
                onClick={() => setAlertsOpen((v) => !v)}
                aria-expanded={alertsOpen}
                aria-label={`View ${urgentCount} urgent reminders and expiring quotes`}
                className="relative h-10 w-10 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 flex items-center justify-center cursor-pointer"
              >
                <AppIcon name="notifications" size={17} />
                {urgentCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-red-600 px-1 text-[11px] font-bold text-white flex items-center justify-center tabular-nums">
                    {urgentCount > 9 ? "9+" : urgentCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {alertsOpen && (
                  <motion.div
                    key="alerts-popover"
                    role="dialog"
                    aria-label="Urgent alerts"
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={POPOVER_TRANSITION}
                    className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-2xl p-4 space-y-4 z-30 origin-top-right"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                      <span className="font-display text-sm font-bold text-slate-900">
                        Urgent attention ({urgentCount})
                      </span>
                      {overdueTasks.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            handleBulkRescheduleOverdue();
                            setAlertsOpen(false);
                          }}
                          className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                        >
                          Reschedule overdue (+2d)
                        </button>
                      )}
                    </div>

                    <div className="max-h-72 overflow-y-auto space-y-2.5">
                      {overdueTasks.map((t) => (
                        <div
                          key={t.id}
                          className="rounded-xl border border-red-200/70 bg-red-50/40 p-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {t.title}
                            </div>
                            <div className="text-[11px] text-red-700 truncate">
                              Overdue · {t.business_name}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCompleteTask(t)}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 shrink-0 cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      ))}

                      {expiringQuotes.map((q) => (
                        <div
                          key={q.id}
                          className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {q.quote_number} · {q.business_name}
                            </div>
                            <div className="text-[11px] text-amber-800">
                              Expires{" "}
                              {q.valid_until ? formatShortDate(q.valid_until) : "soon"} ·{" "}
                              {formatZar(q.total)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setAlertsOpen(false);
                              openDrawer(q.lead_id);
                            }}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 shrink-0 cursor-pointer"
                          >
                            Open
                          </button>
                        </div>
                      ))}

                      {urgentCount === 0 && (
                        <p className="py-4 text-center text-xs text-slate-500">
                          Zero overdue tasks or expiring quotes.
                        </p>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => setSection("Calendar")}
              aria-label="Open calendar"
              className="h-10 w-10 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 flex items-center justify-center cursor-pointer"
            >
              <AppIcon name="calendar" size={17} />
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-5 sm:px-8 py-7 sm:py-9 space-y-8 max-w-[1440px] w-full mx-auto">
          {/* Page Header & Controls */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                {meta.title}
              </h1>
              <p className="text-sm text-slate-500">
                {meta.subtitle}
                {section === "Overview" ? ` · ${workspaceName}` : ""}
              </p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {/* Ownership Filter Toggle */}
              <div
                role="group"
                aria-label="Deal ownership scope"
                className="inline-flex items-center p-1 rounded-xl border border-slate-200 bg-white"
              >
                {(
                  [
                    { key: "all", label: "All team" },
                    { key: "mine", label: "My deals" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setOwnerScope(opt.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                      ownerScope === opt.key
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filter by date range"
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as DateRangeKey)}
                className="h-10 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 focus:border-blue-500 focus:outline-none cursor-pointer"
              >
                <option value="all">All time</option>
                <option value="30d">Last 30 days</option>
                <option value="month">This month</option>
                <option value="quarter">This quarter</option>
                <option value="year">This year</option>
              </select>

              <button
                type="button"
                onClick={() => setFilterBarOpen((v) => !v)}
                aria-expanded={filterBarOpen}
                className={`h-10 inline-flex items-center gap-2 rounded-xl border px-3.5 text-sm font-medium whitespace-nowrap cursor-pointer ${
                  filterBarOpen || tempFilter !== "all"
                    ? "border-blue-300 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <AppIcon name="filter" size={16} />
                <span>Filter</span>
              </button>
            </div>
          </div>

          {/* Expandable Filter Strip */}
          <AnimatePresence initial={false}>
            {filterBarOpen && (
              <motion.div
                key="filter-bar"
                initial={{ opacity: 0, height: 0, y: -4 }}
                animate={{ opacity: 1, height: "auto", y: 0 }}
                exit={{ opacity: 0, height: 0, y: -4 }}
                transition={POPOVER_TRANSITION}
                className="overflow-hidden"
              >
                <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-wrap items-center gap-4">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Lead temperature
                  </span>
                  <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100">
                    {(["all", "hot", "warm", "cold"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTempFilter(t)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap cursor-pointer ${
                          tempFilter === t
                            ? "bg-white text-slate-900 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {t === "all" ? "All leads" : t}
                      </button>
                    ))}
                  </div>
                  {(tempFilter !== "all" ||
                    search ||
                    dateRange !== "all" ||
                    ownerScope !== "all") && (
                    <button
                      type="button"
                      onClick={() => {
                        setTempFilter("all");
                        setSearch("");
                        setDateRange("all");
                        setOwnerScope("all");
                      }}
                      className="ml-auto text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                    >
                      Reset all filters
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Demo Banner */}
          {profile.isDemo && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-900 flex items-center justify-between gap-4">
              <span>
                Guest preview workspace with local browser persistence. Press{" "}
                <kbd className="font-mono font-semibold">⌘K</kbd> to jump or{" "}
                <kbd className="font-mono font-semibold">C</kbd> /{" "}
                <kbd className="font-mono font-semibold">T</kbd> /{" "}
                <kbd className="font-mono font-semibold">Q</kbd> to create.
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="text-xs font-semibold text-amber-950 underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Create workspace
              </button>
            </div>
          )}

          <motion.div
            key={section}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={VIEW_TRANSITION}
            className="space-y-8"
          >
          {/* OVERVIEW */}
          {section === "Overview" && (
            <div className="space-y-8">
              {/* Today's Focus Action Strip */}
              <section
                aria-label="Today's focus"
                className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Today's focus
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Next calls, due follow-ups, hot prospects, and stalled deals.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
                    {overdueTasks.length > 0 && (
                      <button
                        type="button"
                        onClick={handleBulkRescheduleOverdue}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                      >
                        Reschedule overdue (+2d)
                      </button>
                    )}

                    <div className="sm:text-right">
                      <div className="text-xs font-semibold text-slate-800 tabular-nums">
                        {dailyProgress.totalToday > 0
                          ? `${dailyProgress.completedToday} of ${dailyProgress.totalToday} cleared today`
                          : "All caught up today"}
                      </div>
                      <div className="w-32 sm:w-36 h-2 rounded-full bg-slate-100 overflow-hidden mt-1.5">
                        <div
                          className="h-full rounded-full bg-emerald-600 transition-[width] duration-300 ease-out"
                          style={{ width: `${dailyProgress.pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {focusQueue.length > 0 ? (
                  <div
                    className={`grid grid-cols-1 md:grid-cols-2 ${
                      focusQueue.length === 3 ? "xl:grid-cols-3" : ""
                    } gap-4`}
                  >
                    {focusQueue.map((item) => {
                      const task = item.followUpId
                        ? followUps.find((f) => f.id === item.followUpId)
                        : undefined;
                      const subtitleTone =
                        item.kind === "overdue_task"
                          ? "text-red-700"
                          : item.kind === "today_task" || item.kind === "stale_deal"
                          ? "text-amber-700"
                          : "text-blue-700";

                      return (
                        <div
                          key={item.id}
                          className="rounded-xl border border-slate-200/90 bg-slate-50/55 p-4 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex items-start justify-between gap-3">
                              <button
                                type="button"
                                onClick={() => openDrawer(item.leadId)}
                                className="text-left text-xs font-semibold text-slate-500 hover:text-blue-600 truncate cursor-pointer"
                              >
                                {item.businessName}
                              </button>
                              <span className="text-xs font-bold text-slate-900 tabular-nums shrink-0">
                                {formatZar(item.value)}
                              </span>
                            </div>
                            <div className="text-sm font-semibold text-slate-900 leading-snug">
                              {item.title}
                            </div>
                            <div className={`text-xs font-medium ${subtitleTone}`}>
                              {item.subtitle}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <div className="flex items-center gap-1.5">
                              {task && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleCompleteTask(task)}
                                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap cursor-pointer"
                                  >
                                    Done
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSnoozeTask(task, 1)}
                                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                                  >
                                    +1d
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSnoozeTask(task, 7)}
                                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                                  >
                                    Next wk
                                  </button>
                                </>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => openDrawer(item.leadId)}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 whitespace-nowrap cursor-pointer ml-auto"
                            >
                              Open
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/50 px-5 py-6 text-center text-sm text-slate-600">
                    No overdue or urgent items remaining. Pick a deal below or
                    press <kbd className="font-mono font-semibold">C</kbd> to add
                    a new contact.
                  </div>
                )}
              </section>

              {/* 4 KPI Cards */}
              <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-slate-500">
                      New contacts
                    </span>
                    <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                      <AppIcon name="contacts" size={18} />
                    </div>
                  </div>
                  <div className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                    {kpis.newThisMonth}
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    Added this month · {kpis.totalLeads} total in range
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-slate-500">
                      Open deals
                    </span>
                    <div className="h-10 w-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                      <AppIcon name="deals" size={18} />
                    </div>
                  </div>
                  <div className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                    {kpis.openDeals}
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    Active pipeline · {formatZar(kpis.pipelineValue)}
                    {staleMap.size > 0 ? ` · ${staleMap.size} idle` : ""}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-slate-500">
                      Won this month
                    </span>
                    <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      <AppIcon name="reports" size={18} />
                    </div>
                  </div>
                  <div className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                    {formatZar(monthlyWon.thisMonthWon)}
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-xs text-slate-500 tabular-nums">
                      {formatZar(kpis.wonRevenue)} total won ·{" "}
                      {monthlyWon.momDeltaPct !== null
                        ? `${monthlyWon.momDeltaPct >= 0 ? "+" : ""}${
                            monthlyWon.momDeltaPct
                          }% vs last mo`
                        : `${kpis.winRate}% win rate`}
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-[width] duration-300 ease-out"
                        style={{ width: `${monthlyWon.pct}%` }}
                      />
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 tabular-nums">
                      {monthlyWon.pct}% of {formatZar(monthlyWon.target)} monthly
                      target
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-slate-500">
                      Tasks due
                    </span>
                    <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                      <AppIcon name="tasks" size={18} />
                    </div>
                  </div>
                  <div className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                    {kpis.tasksDue}
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    {kpis.overdueCount > 0
                      ? `${kpis.overdueCount} overdue · ${expiringQuotes.length} quotes expiring`
                      : "All follow-ups due today"}
                  </div>
                </div>
              </section>

              {/* Full-Width 5-Stage Deal Pipeline */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 min-w-0">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Deal pipeline
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Drag cards across stages, click → to advance, or open any
                      card for quick logging
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection("Deals")}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap cursor-pointer"
                  >
                    View full board →
                  </button>
                </div>

                <PipelineBoard
                  leads={dashboardLeads}
                  compact
                  showAllWon={showAllWon}
                  staleMap={staleMap}
                  onToggleShowAllWon={() => setShowAllWon((v) => !v)}
                  onMoveStage={handleMoveStage}
                  onOpenDrawer={(lead) => openDrawer(lead.id)}
                />
              </section>

              {/* Trend Chart + Recent Activities */}
              <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 space-y-5 min-w-0">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900">
                        Lead value trend
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Estimated pipeline value by month (last 6 months)
                      </p>
                    </div>
                    <span className="text-xs font-medium text-slate-500">
                      ZAR
                    </span>
                  </div>
                  <TrendChart leads={dashboardLeads} />
                </div>

                <div className="xl:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-5 min-w-0">
                  <div className="space-y-5">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-base font-bold text-slate-900">
                        Recent activities
                      </h3>
                      <select
                        aria-label="Filter recent activities"
                        value={activityFilter}
                        onChange={(e) =>
                          setActivityFilter(
                            e.target.value as
                              | "all"
                              | "email"
                              | "call"
                              | "task"
                              | "note"
                          )
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none cursor-pointer"
                      >
                        <option value="all">All</option>
                        <option value="email">E-mails</option>
                        <option value="call">Calls</option>
                        <option value="task">Tasks</option>
                        <option value="note">Notes</option>
                      </select>
                    </div>

                    <div className="space-y-4">
                      {visibleActivities.map((act) => {
                        const iconName: AppIconName =
                          act.activity_type === "call"
                            ? "phone"
                            : act.activity_type === "meeting"
                            ? "calendar"
                            : act.activity_type === "task"
                            ? "tasks"
                            : act.activity_type === "note"
                            ? "note"
                            : "email";
                        return (
                          <div
                            key={act.id}
                            className="flex items-start gap-3.5 pb-4 border-b border-slate-100 last:border-b-0 last:pb-0"
                          >
                            <div className="h-9 w-9 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                              <AppIcon name={iconName} size={15} />
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="text-sm font-semibold text-slate-900 truncate">
                                {act.summary}
                              </div>
                              <div className="text-xs text-slate-500 truncate">
                                {act.detail}
                              </div>
                            </div>
                            <time className="text-xs text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                              {formatShortDate(act.occurred_at)}
                            </time>
                          </div>
                        );
                      })}
                      {visibleActivities.length === 0 && (
                        <div className="py-8 text-center text-sm text-slate-500">
                          No activities match this filter.
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSection("Tasks")}
                    className="pt-3 border-t border-slate-100 text-xs font-semibold text-blue-600 hover:text-blue-700 text-center cursor-pointer"
                  >
                    Open follow-up tasks →
                  </button>
                </div>
              </section>

              {/* Top Companies + Lead Sources */}
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 min-w-0">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Top companies
                    </h3>
                    <span className="text-xs text-slate-500">By value</span>
                  </div>

                  <div className="space-y-4">
                    {topCompanies.map((c, idx) => (
                      <div key={c.name} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <span className="truncate font-medium text-slate-800">
                            <span className="text-slate-400 mr-2 tabular-nums">
                              {idx + 1}.
                            </span>
                            {c.name}
                          </span>
                          <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                            {formatZar(c.value)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-600 transition-[width] duration-300 ease-out"
                            style={{
                              width: `${Math.max(
                                6,
                                Math.round((c.value / maxCompanyValue) * 100)
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                    {topCompanies.length === 0 && (
                      <div className="py-8 text-center text-sm text-slate-500">
                        No companies in selected range.
                      </div>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 min-w-0">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Lead sources
                    </h3>
                    <span className="text-xs text-slate-500">
                      Acquisition mix
                    </span>
                  </div>
                  <SourceDonut leads={dashboardLeads} />
                </div>
              </section>
            </div>
          )}

          {/* CONTACTS */}
          {section === "Contacts" && (
            <section className="rounded-2xl border border-slate-200 bg-white overflow-clip">
              <div className="p-6 border-b border-slate-200 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      All contacts & opportunities
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 tabular-nums">
                      {scopedLeads.length} matching records · Use{" "}
                      <kbd className="font-mono">J</kbd>/
                      <kbd className="font-mono">K</kbd> +{" "}
                      <kbd className="font-mono">Enter</kbd> to browse
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search contacts..."
                      aria-label="Filter contacts"
                      className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                    />
                    <select
                      aria-label="Filter by temperature"
                      value={tempFilter}
                      onChange={(e) =>
                        setTempFilter(e.target.value as LeadTemperature | "all")
                      }
                      className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-500 focus:outline-none cursor-pointer"
                    >
                      <option value="all">All temperatures</option>
                      <option value="hot">Hot</option>
                      <option value="warm">Warm</option>
                      <option value="cold">Cold</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setModal("csv_import")}
                      className="h-9 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <AppIcon name="upload" size={14} />
                      <span>Import</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportCsv(scopedLeads)}
                      className="h-9 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <AppIcon name="download" size={14} />
                      <span>Export CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLead(null);
                        setDefaultModalLeadId(undefined);
                        setModal("lead");
                      }}
                      className="h-9 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      + Add contact
                    </button>
                  </div>
                </div>

                {/* Saved Filter Views */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {(
                    [
                      { key: "all", label: "All records" },
                      { key: "mine", label: "My deals" },
                      { key: "hot_open", label: "Hot open" },
                      {
                        key: "needs_touch",
                        label: `Needs touch (${staleMap.size})`,
                      },
                    ] as const
                  ).map((view) => (
                    <button
                      key={view.key}
                      type="button"
                      onClick={() => setSavedView(view.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border ${
                        savedView === view.key
                          ? "bg-blue-50 text-blue-700 border-blue-200"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {view.label}
                    </button>
                  ))}
                </div>

              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="pl-6 pr-2 py-3.5 w-10">
                        <input
                          type="checkbox"
                          aria-label="Select all contacts on page"
                          checked={allPageIdsSelected}
                          onChange={(e) => {
                            const next = new Set(selectedIds);
                            if (e.target.checked) {
                              paginatedContacts.pageItems.forEach((l) =>
                                next.add(l.id)
                              );
                            } else {
                              paginatedContacts.pageItems.forEach((l) =>
                                next.delete(l.id)
                              );
                            }
                            setSelectedIds(next);
                          }}
                          className="h-4 w-4 rounded border-slate-300 cursor-pointer"
                        />
                      </th>
                      <th className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => handleToggleSort("business_name")}
                          className="inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer"
                        >
                          <span>Business / contact</span>
                          <AppIcon name="sort" size={12} />
                        </button>
                      </th>
                      <th className="px-5 py-3.5">Owner</th>
                      <th className="px-5 py-3.5">Temperature</th>
                      <th className="px-5 py-3.5">Deal stage</th>
                      <th className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleSort("estimated_value")}
                          className="inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer ml-auto"
                        >
                          <span>Est. value</span>
                          <AppIcon name="sort" size={12} />
                        </button>
                      </th>
                      <th className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => handleToggleSort("created_at")}
                          className="inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer"
                        >
                          <span>Added</span>
                          <AppIcon name="sort" size={12} />
                        </button>
                      </th>
                      <th className="px-6 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {paginatedContacts.pageItems.map((l, idx) => {
                      const idleDays = staleMap.get(l.id);
                      const isChecked = selectedIds.has(l.id);
                      const isKeyActive = idx === highlightedIdx;
                      return (
                        <tr
                          key={l.id}
                          className={`${
                            isKeyActive
                              ? "bg-blue-50/70"
                              : "hover:bg-slate-50/70"
                          }`}
                        >
                          <td className="pl-6 pr-2 py-4">
                            <input
                              type="checkbox"
                              aria-label={`Select ${l.business_name}`}
                              checked={isChecked}
                              onChange={(e) => {
                                const next = new Set(selectedIds);
                                if (e.target.checked) next.add(l.id);
                                else next.delete(l.id);
                                setSelectedIds(next);
                              }}
                              className="h-4 w-4 rounded border-slate-300 cursor-pointer"
                            />
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openDrawer(l.id)}
                                className="text-left font-semibold text-slate-900 hover:text-blue-600 cursor-pointer"
                              >
                                {l.business_name}
                              </button>
                              {idleDays !== undefined && (
                                <span className="text-[11px] font-semibold text-amber-700 tabular-nums">
                                  · {idleDays}d idle
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {l.contact_person || l.email || "No contact details"}
                            </div>
                          </td>
                          <td className="px-5 py-4 text-slate-600 whitespace-nowrap text-xs">
                            {l.owner || "Unassigned"}
                          </td>
                          <td className="px-5 py-4">
                            <select
                              aria-label={`Temperature for ${l.business_name}`}
                              value={l.temperature}
                              onChange={(e) =>
                                handleUpdateLeadFields(
                                  l.id,
                                  {
                                    temperature: e.target
                                      .value as LeadTemperature,
                                  },
                                  `Changed ${l.business_name} to ${e.target.value}`
                                )
                              }
                              className={`rounded-md border px-2 py-1 text-xs font-semibold capitalize focus:outline-none cursor-pointer ${TEMP_SELECT_CLASS[l.temperature]}`}
                            >
                              <option value="hot">Hot</option>
                              <option value="warm">Warm</option>
                              <option value="cold">Cold</option>
                            </select>
                          </td>
                          <td className="px-5 py-4">
                            <StageBadge value={l.status} />
                          </td>
                          <td className="px-5 py-4 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatZar(l.estimated_value)}
                          </td>
                          <td className="px-5 py-4 text-slate-500 tabular-nums whitespace-nowrap">
                            {formatShortDate(l.created_at)}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openDrawer(l.id)}
                                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 cursor-pointer"
                              >
                                Open
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingLead(l);
                                  setModal("lead");
                                }}
                                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                Edit
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {scopedLeads.length === 0 && (
                  <div className="py-12 px-6 text-center space-y-3">
                    <p className="text-sm text-slate-500">
                      No contacts match your current saved view or filters.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setTempFilter("all");
                        setDateRange("all");
                        setSavedView("all");
                        setOwnerScope("all");
                      }}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Clear filters
                    </button>
                  </div>
                )}
              </div>

              {/* Sticky Multi-select Bulk Action Bar */}
              <AnimatePresence>
                {selectedIds.size > 0 && (
                  <motion.div
                    key="bulk-action-bar"
                    initial={{ opacity: 0, y: 12, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.98 }}
                    transition={TOAST_TRANSITION}
                    className="sticky bottom-4 z-20 mx-4 sm:mx-6 my-3 rounded-xl border border-slate-800 bg-slate-900 text-white px-4 py-3 shadow-xl flex flex-wrap items-center justify-between gap-3"
                  >
                    <span className="text-xs font-semibold tabular-nums">
                      {selectedIds.size} selected
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {(["hot", "warm", "cold"] as LeadTemperature[]).map(
                        (t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() =>
                              handleBulkUpdate(
                                { temperature: t },
                                `temperature: ${t}`
                              )
                            }
                            className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold capitalize hover:bg-white/20 cursor-pointer"
                          >
                            Set {t}
                          </button>
                        )
                      )}
                      <select
                        aria-label="Bulk move stage"
                        defaultValue=""
                        onChange={(e) => {
                          if (!e.target.value) return;
                          const stage = e.target.value as StageKey;
                          handleBulkUpdate(
                            {
                              status: stage,
                              closed_at:
                                stage === "won"
                                  ? new Date().toISOString()
                                  : undefined,
                            },
                            `stage: ${stage}`
                          );
                        }}
                        className="rounded-lg bg-white/10 border border-white/15 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                      >
                        <option value="" className="text-slate-900">
                          Move stage...
                        </option>
                        {PIPELINE_STAGES.map((s) => (
                          <option
                            key={s.key}
                            value={s.key}
                            className="text-slate-900"
                          >
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          handleExportCsv(
                            leads.filter((l) => selectedIds.has(l.id))
                          )
                        }
                        className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold hover:bg-white/20 cursor-pointer"
                      >
                        Export CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedIds(new Set())}
                        className="text-xs text-slate-300 hover:text-white ml-1 cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {renderPaginationBar(
                scopedLeads.length,
                paginatedContacts.currentPage,
                paginatedContacts.totalPages,
                setContactPage,
                contactPageSize,
                setContactPageSize
              )}
            </section>
          )}

          {/* COMPANIES */}
          {section === "Companies" && (
            <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="p-6 border-b border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Business accounts
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {companyAccounts.length} organisations
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-6 py-3.5">Company</th>
                      <th className="px-5 py-3.5">Industry</th>
                      <th className="px-5 py-3.5">Primary contact</th>
                      <th className="px-5 py-3.5 text-right">Open deals</th>
                      <th className="px-6 py-3.5 text-right">Total value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {paginatedCompanies.pageItems.map((acc) => (
                      <tr key={acc.business_name} className="hover:bg-slate-50/70">
                        <td className="px-6 py-4">
                          <button
                            type="button"
                            onClick={() => openDrawer(acc.leadId)}
                            className="text-left font-semibold text-slate-900 hover:text-blue-600 cursor-pointer"
                          >
                            {acc.business_name}
                          </button>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {acc.contact_detail}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {acc.business_type}
                        </td>
                        <td className="px-5 py-4 text-slate-700">
                          {acc.contact_person}
                        </td>
                        <td className="px-5 py-4 text-right tabular-nums text-slate-700">
                          {acc.openDeals}
                        </td>
                        <td className="px-6 py-4 text-right font-semibold text-slate-900 tabular-nums">
                          {formatZar(acc.totalValue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {renderPaginationBar(
                companyAccounts.length,
                paginatedCompanies.currentPage,
                paginatedCompanies.totalPages,
                setCompaniesPage
              )}
            </section>
          )}

          {/* DEALS */}
          {section === "Deals" && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    All deal stages
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {kpis.openDeals} active opportunities ·{" "}
                    {formatZar(kpis.pipelineValue)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingLead(null);
                    setDefaultModalLeadId(undefined);
                    setModal("lead");
                  }}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  + Add opportunity
                </button>
              </div>
              <PipelineBoard
                leads={dashboardLeads}
                compact={false}
                showAllWon={showAllWon}
                staleMap={staleMap}
                onToggleShowAllWon={() => setShowAllWon((v) => !v)}
                onMoveStage={handleMoveStage}
                onOpenDrawer={(lead) => openDrawer(lead.id)}
              />
            </section>
          )}

          {/* QUOTATIONS */}
          {section === "Quotations" && (
            <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="p-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Quotations
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {filteredQuotes.length} quote records · Changing status to
                    Sent or Accepted syncs the deal automatically
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRevisingQuote(null);
                    setDefaultModalLeadId(undefined);
                    setModal("quote");
                  }}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  + New quotation
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-6 py-3.5">Quote number</th>
                      <th className="px-5 py-3.5">Business</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">Valid until</th>
                      <th className="px-5 py-3.5 text-right">Total value</th>
                      <th className="px-6 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {paginatedQuotes.pageItems.map((q) => (
                      <tr key={q.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-4 font-mono text-xs font-semibold text-slate-900">
                          {q.quote_number}
                        </td>
                        <td className="px-5 py-4 font-medium text-slate-800">
                          <button
                            type="button"
                            onClick={() => openDrawer(q.lead_id)}
                            className="hover:text-blue-600 cursor-pointer"
                          >
                            {q.business_name}
                          </button>
                        </td>
                        <td className="px-5 py-4">
                          <select
                            aria-label={`Status for quote ${q.quote_number}`}
                            value={q.status}
                            onChange={(e) =>
                              handleUpdateQuoteStatus(
                                q,
                                e.target.value as Quote["status"]
                              )
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            <option value="draft">Draft</option>
                            <option value="sent">Sent</option>
                            <option value="accepted">Accepted</option>
                            <option value="rejected">Rejected</option>
                            <option value="expired">Expired</option>
                          </select>
                        </td>
                        <td className="px-5 py-4 text-slate-500 tabular-nums">
                          {q.valid_until ? formatShortDate(q.valid_until) : "—"}
                        </td>
                        <td className="px-5 py-4 text-right font-semibold text-slate-900 tabular-nums">
                          {formatZar(q.total)}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setRevisingQuote(q);
                                setModal("quote");
                              }}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              Revise
                            </button>
                            <button
                              type="button"
                              onClick={() => setPrintingQuote(q)}
                              aria-label={`Print ${q.quote_number}`}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              Print
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {renderPaginationBar(
                filteredQuotes.length,
                paginatedQuotes.currentPage,
                paginatedQuotes.totalPages,
                setQuotesPage
              )}
            </section>
          )}

          {/* PRODUCTS & SERVICES */}
          {section === "Products & services" && (
            <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="p-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Product catalogue
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {filteredProducts.length} products & services
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModal("product")}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  + Add product
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-6 py-3.5">Product / service</th>
                      <th className="px-5 py-3.5">SKU</th>
                      <th className="px-5 py-3.5">Category</th>
                      <th className="px-5 py-3.5 text-right">Unit price</th>
                      <th className="px-6 py-3.5">Availability</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {paginatedProducts.pageItems.map((prod) => (
                      <tr key={prod.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-4 font-semibold text-slate-900">
                          {prod.name}
                        </td>
                        <td className="px-5 py-4 font-mono text-xs text-slate-600">
                          {prod.sku || "—"}
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {prod.category || "—"}
                        </td>
                        <td className="px-5 py-4 text-right font-semibold text-slate-900 tabular-nums">
                          {formatZar(prod.unit_price)}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs font-semibold ${
                              prod.active
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
                                : "bg-slate-100 text-slate-600 border-slate-200"
                            }`}
                          >
                            {prod.active ? "Active" : "Inactive"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {renderPaginationBar(
                filteredProducts.length,
                paginatedProducts.currentPage,
                paginatedProducts.totalPages,
                setProductsPage
              )}
            </section>
          )}

          {/* TASKS */}
          {section === "Tasks" && (
            <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="p-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Follow-up tasks
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {followUps.filter((f) => !f.completed_at).length} open
                    reminders · {kpis.tasksDue} due today or overdue
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  {overdueTasks.length > 0 && (
                    <button
                      type="button"
                      onClick={handleBulkRescheduleOverdue}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Reschedule overdue (+2d)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setDefaultModalLeadId(undefined);
                      setModal("followup");
                    }}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    + Add follow-up
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-6 py-3.5">Task</th>
                      <th className="px-5 py-3.5">Business</th>
                      <th className="px-5 py-3.5">Due date</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-6 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {paginatedTasks.pageItems.map((f) => {
                      const overdue =
                        !f.completed_at &&
                        new Date(f.due_at).getTime() < Date.now();
                      return (
                        <tr key={f.id} className="hover:bg-slate-50/70">
                          <td className="px-6 py-4">
                            <div className="font-semibold text-slate-900">
                              {f.title}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {f.notes || "Customer follow-up"}
                            </div>
                          </td>
                          <td className="px-5 py-4 text-slate-700">
                            <button
                              type="button"
                              onClick={() => openDrawer(f.lead_id)}
                              className="hover:text-blue-600 cursor-pointer"
                            >
                              {f.business_name}
                            </button>
                          </td>
                          <td className="px-5 py-4 text-slate-600 tabular-nums whitespace-nowrap">
                            {new Intl.DateTimeFormat("en-ZA", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            }).format(new Date(f.due_at))}
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs font-semibold ${
                                f.completed_at
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
                                  : overdue
                                  ? "bg-red-50 text-red-700 border-red-200/80"
                                  : "bg-blue-50 text-blue-700 border-blue-200/80"
                              }`}
                            >
                              {f.completed_at
                                ? "Completed"
                                : overdue
                                ? "Overdue"
                                : "Open"}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            {!f.completed_at && (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleSnoozeTask(f, 1)}
                                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                                >
                                  +1d
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCompleteTask(f)}
                                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                >
                                  Complete
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {renderPaginationBar(
                followUps.length,
                paginatedTasks.currentPage,
                paginatedTasks.totalPages,
                setTasksPage
              )}
            </section>
          )}

          {/* CALENDAR */}
          {section === "Calendar" && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Upcoming 14-day schedule
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Open customer follow-ups grouped by due date
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDefaultModalLeadId(undefined);
                    setModal("followup");
                  }}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  + New reminder
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3.5">
                {Array.from({ length: 14 }, (_, i) => {
                  const day = new Date();
                  day.setDate(day.getDate() + i);
                  const items = followUps.filter(
                    (f) =>
                      !f.completed_at &&
                      new Date(f.due_at).toDateString() === day.toDateString()
                  );
                  return (
                    <div
                      key={i}
                      className="min-h-[116px] rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2.5"
                    >
                      <div className="text-xs font-bold text-slate-900 tabular-nums">
                        {new Intl.DateTimeFormat("en-ZA", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        }).format(day)}
                      </div>
                      <div className="space-y-1.5">
                        {items.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => openDrawer(item.lead_id)}
                            className="w-full text-left rounded-lg bg-blue-50 border border-blue-200/70 px-2.5 py-1.5 text-xs font-medium text-blue-800 leading-snug hover:bg-blue-100 cursor-pointer"
                          >
                            {item.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* E-MAILS */}
          {section === "E-mails" && (
            <div className="space-y-6">
              {/* 1-Click Outreach Composer */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      1-click outreach templates
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Pick a recipient and copy or launch a pre-filled follow-up
                      — automatically logged to activity history
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="outreach-lead"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Customer
                    </label>
                    <SmartCombobox<Lead>
                      id="outreach-lead"
                      value={outreachLeadQuery}
                      onChangeValue={(val) => {
                        setOutreachLeadQuery(val);
                        const exact = leads.find(
                          (l) => l.business_name.toLowerCase() === val.trim().toLowerCase()
                        );
                        if (exact) {
                          setOutreachLeadId(exact.id);
                        }
                      }}
                      options={leads.map(
                        (l): SmartOption<Lead> => ({
                          id: l.id,
                          label: l.business_name,
                          meta: `${l.contact_person || l.email || "No contact"} · ${
                            PIPELINE_STAGES.find((s) => s.key === l.status)?.label || l.status
                          }`,
                          rightText: formatZar(l.estimated_value),
                          payload: l,
                        })
                      )}
                      allowFreeText={false}
                      onSelectOption={(opt) => {
                        if (opt.payload) {
                          setOutreachLeadId(opt.payload.id);
                          setOutreachLeadQuery(opt.payload.business_name);
                          const st = opt.payload.status;
                          if (st === "quoted" || st === "negotiation") {
                            setOutreachTemplateId("quote_checkin");
                          } else if (st === "contacted") {
                            setOutreachTemplateId("sample_review");
                          } else {
                            setOutreachTemplateId("seasonal_restock");
                          }
                        }
                      }}
                      placeholder="Type customer or contact name..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="outreach-tpl"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Template
                    </label>
                    <select
                      id="outreach-tpl"
                      value={outreachTemplateId}
                      onChange={(e) => setOutreachTemplateId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                    >
                      {EMAIL_TEMPLATES.map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {tpl.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                  <div className="text-xs font-bold text-slate-800">
                    Subject: {activeTemplate.subject}
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 leading-relaxed">
                    {outreachBody}
                  </pre>
                </div>

                {outreachLead && (
                  <div className="flex flex-wrap items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        handleCopyText("Email template", outreachBody);
                        handleLogQuickActivity(
                          outreachLead.id,
                          "email",
                          `Copied "${activeTemplate.label}" template`
                        );
                      }}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <AppIcon name="copy" size={14} />
                      <span>Copy & log</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSendingEmailModalLead(outreachLead)}
                      className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      <AppIcon name="email" size={14} />
                      <span>Send email now</span>
                    </button>
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Email log
                  </h3>
                  <span className="text-xs text-slate-500">
                    Recent correspondence
                  </span>
                </div>
                <div className="space-y-4">
                  {activities
                    .filter((a) => a.activity_type === "email")
                    .map((a) => (
                      <div
                        key={a.id}
                        className="flex items-start gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50/40"
                      >
                        <div className="h-9 w-9 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                          <AppIcon name="email" size={16} />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="text-sm font-semibold text-slate-900">
                            {a.summary}
                          </div>
                          <div className="text-xs text-slate-500">
                            {a.detail}
                          </div>
                        </div>
                        <time className="text-xs text-slate-400 tabular-nums">
                          {formatShortDate(a.occurred_at)}
                        </time>
                      </div>
                    ))}
                </div>
              </section>
            </div>
          )}

          {/* AUTOMATIONS */}
          {section === "Automations" && (
            <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {automations.map((rule) => (
                <div
                  key={rule.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {rule.title}
                      </h3>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={rule.enabled}
                        aria-label={`Toggle ${rule.title}`}
                        onClick={() => {
                          setAutomations((prev) =>
                            prev.map((r) =>
                              r.id === rule.id
                                ? { ...r, enabled: !r.enabled }
                                : r
                            )
                          );
                          showToast(
                            `${rule.title} preference ${
                              rule.enabled ? "paused" : "enabled"
                            }. No background automation is triggered yet.`
                          );
                        }}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                          rule.enabled ? "bg-blue-600" : "bg-slate-200"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            rule.enabled ? "translate-x-6" : "translate-x-1"
                          }`}
                        />
                      </button>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {rule.description}
                    </p>
                  </div>
                  <div className="text-xs font-semibold text-slate-500">
                    {canPersist ? "Rule preference only · automation connection pending" : rule.enabled ? "Active in this preview" : "Paused"}
                  </div>
                </div>
              ))}
            </section>
          )}

          {/* REPORTS */}
          {section === "Reports" && (
            <div className="space-y-6">
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Stage conversion funnel
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Share of leads progressing through each pipeline stage
                    </p>
                  </div>
                  <PipelineFunnelChart leads={dashboardLeads} />
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Lost deal reasons
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Why opportunities slipped out of the active pipeline
                    </p>
                  </div>
                  <LostReasonsChart leads={dashboardLeads} />
                </div>
              </section>

              <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Lead value trend
                  </h3>
                  <TrendChart leads={dashboardLeads} />
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Top companies
                  </h3>
                  <div className="space-y-4">
                    {topCompanies.map((c, idx) => (
                      <div key={c.name} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <span className="truncate font-medium text-slate-800">
                            {idx + 1}. {c.name}
                          </span>
                          <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                            {formatZar(c.value)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-600 transition-[width] duration-300 ease-out"
                            style={{
                              width: `${Math.max(
                                6,
                                Math.round((c.value / maxCompanyValue) * 100)
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Lead sources
                  </h3>
                  <SourceDonut leads={dashboardLeads} />
                </div>
              </section>
            </div>
          )}

          {/* SETTINGS */}
          {section === "Settings" && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6 max-w-3xl">
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Workspace profile & goals
                </h3>
                <p className="text-xs text-slate-500">
                  Changes persist automatically in your browser storage
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="set-org"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Business name
                  </label>
                  <input
                    id="set-org"
                    name="organization"
                    autoComplete="organization"
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    onBlur={() => setWorkspaceName((v) => toSmartTitleCase(v) || v)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="set-target"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Monthly revenue target (ZAR)
                    </label>
                    <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                      {formatZar(monthlyTarget)}
                    </span>
                  </div>
                  <input
                    id="set-target"
                    type="number"
                    inputMode="numeric"
                    min="1000"
                    step="5000"
                    value={monthlyTarget}
                    onChange={(e) =>
                      setMonthlyTarget(
                        Math.max(1000, Number(e.target.value || 1000))
                      )
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {[100000, 150000, 250000, 500000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setMonthlyTarget(amt)}
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold tabular-nums cursor-pointer ${
                          monthlyTarget === amt
                            ? "border-blue-500 bg-blue-50 text-blue-700"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        R {amt / 1000}k
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="set-role"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Your role
                  </label>
                  <input
                    id="set-role"
                    value={profile.role}
                    readOnly
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600"
                  />
                </div>
                <div>
                  <label
                    htmlFor="set-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Account email
                  </label>
                  <input
                    id="set-email"
                    value={profile.email}
                    readOnly
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (canPersist) {
                      showToast("Sample reset is disabled for a connected business workspace.");
                      return;
                    }
                    setLeads(initialLeads);
                    setFollowUps(initialFollowUps);
                    setActivities(initialActivities);
                    setQuotes(initialQuotes);
                    setProducts(initialProducts);
                    setAutomations(initialAutomations);
                    setWorkspaceName(profile.organizationName);
                    setMonthlyTarget(150000);
                    setRecentLeadIds([]);
                    showToast("Workspace reset to default sample records.");
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <AppIcon name="refresh" size={14} />
                  <span>Reset sample data</span>
                </button>

                <button
                  type="button"
                  onClick={() => showToast("Workspace settings saved.")}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  Save workspace settings
                </button>
              </div>
            </section>
          )}
          </motion.div>

          {/* Quiet Footer */}
          <footer className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500">
            <span>SalesPilot · {workspaceName}</span>
            <span>
              {profile.isDemo
                ? "Guest demonstration · Saved locally in this browser."
                : "Workspace changes saved locally."}
            </span>
          </footer>
        </main>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {modal === "lead" && (
          <LeadModal
            key="modal-lead"
            editing={editingLead}
            defaultOwner={profile.name}
            existingLeads={leads}
            products={products}
            onOpenExisting={(existingId) => {
              setModal(null);
              setEditingLead(null);
              openDrawer(existingId);
            }}
            onClose={() => {
              setModal(null);
              setEditingLead(null);
            }}
            onSave={handleSaveLead}
          />
        )}
        {modal === "followup" && (
          <FollowUpModal
            key="modal-followup"
            activeLeads={activeLeads}
            defaultLeadId={defaultModalLeadId}
            onClose={() => {
              setModal(null);
              setDefaultModalLeadId(undefined);
            }}
            onSave={handleSaveTask}
          />
        )}
        {modal === "quote" && (
          <QuoteModal
            key="modal-quote"
            leads={leads}
            products={products}
            quotes={quotes}
            defaultLeadId={defaultModalLeadId}
            initialQuote={revisingQuote}
            onClose={() => {
              setModal(null);
              setRevisingQuote(null);
              setDefaultModalLeadId(undefined);
            }}
            onSave={handleSaveQuote}
          />
        )}
        {modal === "product" && (
          <ProductModal
            key="modal-product"
            existingProducts={products}
            onClose={() => setModal(null)}
            onSave={handleSaveProduct}
          />
        )}
        {modal === "csv_import" && (
          <CsvImportModal
            key="modal-csv-import"
            defaultOwner={profile.name}
            onClose={() => setModal(null)}
            onImport={handleImportCsv}
          />
        )}
        {printingQuote && (
          <PrintQuoteModal
            key="modal-print-quote"
            quote={printingQuote}
            lead={leads.find((l) => l.id === printingQuote.lead_id)}
            workspaceName={workspaceName}
            onClose={() => setPrintingQuote(null)}
          />
        )}
        {pendingLostLead && (
          <LostReasonModal
            key="modal-lost-reason"
            lead={pendingLostLead}
            onCancel={() => setPendingLostLead(null)}
            onConfirm={(reason) => {
              applyStageMove(pendingLostLead, "lost", reason);
              setPendingLostLead(null);
            }}
          />
        )}
        {sendingEmailModalLead && (
          <SendEmailModal
            key="modal-send-email"
            lead={sendingEmailModalLead}
            initialSubject={activeTemplate.subject}
            initialBody={outreachBody}
            onClose={() => setSendingEmailModalLead(null)}
            onSend={handleSendEmailAction}
          />
        )}
      </AnimatePresence>

      {/* Contact Slide-Over Drawer */}
      <ContactDrawer
        lead={drawerLead}
        followUps={followUps}
        quotes={quotes}
        activities={activities}
        staleDays={drawerLead ? staleMap.get(drawerLead.id) : undefined}
        onClose={() => setDrawerLeadId(null)}
        onUpdateLead={handleUpdateLeadFields}
        onChangeStage={handleMoveStage}
        onLogQuickActivity={handleLogQuickActivity}
        onCompleteTask={handleCompleteTask}
        onSnoozeTask={handleSnoozeTask}
        onOpenFullEdit={(lead) => {
          setEditingLead(lead);
          setModal("lead");
        }}
        onCreateQuoteForLead={(lead) => {
          setRevisingQuote(null);
          setDefaultModalLeadId(lead.id);
          setModal("quote");
        }}
        onCreateTaskForLead={(lead) => {
          setDefaultModalLeadId(lead.id);
          setModal("followup");
        }}
        onPrintQuote={(q) => setPrintingQuote(q)}
        onReviseQuote={(q) => {
          setRevisingQuote(q);
          setModal("quote");
        }}
        onCopyText={handleCopyText}
      />

      {/* Command Palette */}
      <CommandPalette
        open={paletteOpen}
        leads={leads}
        recentLeadIds={recentLeadIds}
        quotes={quotes}
        products={products}
        onClose={() => setPaletteOpen(false)}
        onSelectLead={(lead) => openDrawer(lead.id)}
        onNavigate={(sec) => setSection(sec)}
        onOpenModal={(target) => {
          setEditingLead(null);
          setRevisingQuote(null);
          setDefaultModalLeadId(undefined);
          setModal(target);
        }}
      />

      {/* 5-Second Undo Toast */}
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
