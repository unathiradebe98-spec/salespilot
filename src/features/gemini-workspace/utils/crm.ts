import type {
  ActivityItem,
  DateRangeKey,
  FocusItem,
  FollowUp,
  Lead,
  LeadTemperature,
  LostReason,
  Quote,
  QuoteLineItem,
  SavedContactView,
  SortDir,
  SortKey,
  StageKey,
} from "../types/crm";
import {
  deriveProfileFromEmail,
  formatEmailInput,
  formatZaPhone,
  inferBusinessType,
  toSmartTitleCase,
} from "./smartInput";

export interface StageMeta {
  key: Exclude<StageKey, "lost">;
  label: string;
  color: string;
  dotClass: string;
}

export const PIPELINE_STAGES: StageMeta[] = [
  { key: "new", label: "New lead", color: "#2563eb", dotClass: "bg-blue-600" },
  {
    key: "contacted",
    label: "Contact made",
    color: "#d97706",
    dotClass: "bg-amber-600",
  },
  {
    key: "quoted",
    label: "Quote sent",
    color: "#7c3aed",
    dotClass: "bg-violet-600",
  },
  {
    key: "negotiation",
    label: "Negotiation",
    color: "#0284c7",
    dotClass: "bg-sky-600",
  },
  { key: "won", label: "Won", color: "#16a34a", dotClass: "bg-emerald-600" },
];

export const STAGE_RANK: Record<StageKey, number> = {
  new: 0,
  contacted: 1,
  quoted: 2,
  negotiation: 3,
  won: 4,
  lost: -1,
};

export const NEXT_STAGE_MAP: Partial<Record<StageKey, StageKey>> = {
  new: "contacted",
  contacted: "quoted",
  quoted: "negotiation",
  negotiation: "won",
};

export const SOURCE_COLORS = [
  "#2563eb",
  "#0ea5e9",
  "#7c3aed",
  "#16a34a",
  "#d97706",
];

export function formatZar(value: number): string {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-ZA", {
    day: "2-digit",
    month: "short",
  }).format(d);
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2);
  if (!parts.length) return "SP";
  return parts.map((p) => p[0].toUpperCase()).join("");
}

export function getLeadIdleDays(
  lead: Lead,
  activities: ActivityItem[],
  now: Date = new Date()
): number {
  let latestMs = new Date(lead.created_at).getTime();
  for (const act of activities) {
    if (act.lead_id === lead.id) {
      const t = new Date(act.occurred_at).getTime();
      if (t > latestMs) latestMs = t;
    }
  }
  const diffDays = Math.floor((now.getTime() - latestMs) / 86400000);
  return Math.max(0, diffDays);
}

export function isDealStale(
  lead: Lead,
  followUps: FollowUp[],
  activities: ActivityItem[],
  now: Date = new Date(),
  staleDays = 7
): boolean {
  if (lead.status === "won" || lead.status === "lost") return false;
  const hasOpenTask = followUps.some(
    (f) => f.lead_id === lead.id && !f.completed_at
  );
  if (hasOpenTask) return false;
  return getLeadIdleDays(lead, activities, now) >= staleDays;
}

export function computeStaleLeadMap(
  leads: Lead[],
  followUps: FollowUp[],
  activities: ActivityItem[],
  now: Date = new Date(),
  staleDays = 7
): Map<string, number> {
  const map = new Map<string, number>();
  for (const lead of leads) {
    if (isDealStale(lead, followUps, activities, now, staleDays)) {
      map.set(lead.id, getLeadIdleDays(lead, activities, now));
    }
  }
  return map;
}

export function filterLeadsByDateRange(
  leads: Lead[],
  range: DateRangeKey,
  now: Date = new Date()
): Lead[] {
  if (range === "all") return leads;
  const start = new Date(now);
  if (range === "30d") {
    start.setDate(start.getDate() - 30);
  } else if (range === "month") {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
  } else if (range === "quarter") {
    const qMonth = Math.floor(now.getMonth() / 3) * 3;
    start.setMonth(qMonth, 1);
    start.setHours(0, 0, 0, 0);
  } else if (range === "year") {
    start.setMonth(0, 1);
    start.setHours(0, 0, 0, 0);
  }
  const startMs = start.getTime();
  return leads.filter((lead) => new Date(lead.created_at).getTime() >= startMs);
}

export function filterLeads(
  leads: Lead[],
  options: {
    search?: string;
    temperature?: LeadTemperature | "all";
    dateRange?: DateRangeKey;
    ownerName?: string;
    onlyMine?: boolean;
    savedView?: SavedContactView;
    staleIds?: Set<string>;
    now?: Date;
  }
): Lead[] {
  const query = (options.search || "").trim().toLowerCase();
  const temp = options.temperature || "all";
  const scoped = filterLeadsByDateRange(
    leads,
    options.dateRange || "all",
    options.now
  );

  return scoped.filter((lead) => {
    if (
      (options.onlyMine || options.savedView === "mine") &&
      options.ownerName &&
      lead.owner !== options.ownerName
    ) {
      return false;
    }
    if (options.savedView === "hot_open") {
      if (
        lead.temperature !== "hot" ||
        lead.status === "won" ||
        lead.status === "lost"
      ) {
        return false;
      }
    }
    if (options.savedView === "needs_touch" && options.staleIds) {
      if (!options.staleIds.has(lead.id)) return false;
    }
    if (temp !== "all" && lead.temperature !== temp) return false;
    if (!query) return true;
    const haystack = [
      lead.business_name,
      lead.contact_person || "",
      lead.email || "",
      lead.business_type || "",
      lead.products_needed || "",
      lead.source || "",
      lead.owner || "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
}

export function sortLeads(
  leads: Lead[],
  sortKey: SortKey,
  sortDir: SortDir
): Lead[] {
  const factor = sortDir === "asc" ? 1 : -1;
  return [...leads].sort((a, b) => {
    if (sortKey === "estimated_value") {
      return (Number(a.estimated_value || 0) - Number(b.estimated_value || 0)) * factor;
    }
    if (sortKey === "business_name") {
      return a.business_name.localeCompare(b.business_name) * factor;
    }
    return (
      (new Date(a.created_at).getTime() - new Date(b.created_at).getTime()) * factor
    );
  });
}

export function computeKpis(
  leads: Lead[],
  followUps: FollowUp[],
  now: Date = new Date()
) {
  const active = leads.filter((l) => l.status !== "won" && l.status !== "lost");
  const won = leads.filter((l) => l.status === "won");
  const pipelineValue = active.reduce(
    (sum, l) => sum + Number(l.estimated_value || 0),
    0
  );
  const wonRevenue = won.reduce(
    (sum, l) => sum + Number(l.estimated_value || 0),
    0
  );

  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const tasksDue = followUps.filter(
    (f) => !f.completed_at && new Date(f.due_at).getTime() <= endOfToday.getTime()
  ).length;
  const overdueCount = followUps.filter(
    (f) => !f.completed_at && new Date(f.due_at).getTime() < startOfToday.getTime()
  ).length;

  const newThisMonth = leads.filter((l) => {
    const d = new Date(l.created_at);
    return (
      d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    );
  }).length;

  const winRate =
    leads.length > 0 ? Math.round((won.length / leads.length) * 100) : 0;

  return {
    totalLeads: leads.length,
    newThisMonth,
    openDeals: active.length,
    pipelineValue,
    wonRevenue,
    wonCount: won.length,
    winRate,
    tasksDue,
    overdueCount,
  };
}

export function computeMonthlyWonProgress(
  leads: Lead[],
  target: number,
  now: Date = new Date()
) {
  const safeTarget = Math.max(1, target);
  const currMonth = now.getMonth();
  const currYear = now.getFullYear();

  const prevDate = new Date(currYear, currMonth - 1, 1);
  const prevMonth = prevDate.getMonth();
  const prevYear = prevDate.getFullYear();

  let thisMonthWon = 0;
  let lastMonthWon = 0;

  for (const lead of leads) {
    if (lead.status !== "won") continue;
    const d = new Date(lead.closed_at || lead.created_at);
    const val = Number(lead.estimated_value || 0);
    if (d.getMonth() === currMonth && d.getFullYear() === currYear) {
      thisMonthWon += val;
    } else if (d.getMonth() === prevMonth && d.getFullYear() === prevYear) {
      lastMonthWon += val;
    }
  }

  const pct = Math.min(100, Math.round((thisMonthWon / safeTarget) * 100));
  const remaining = Math.max(0, safeTarget - thisMonthWon);
  const momDeltaPct =
    lastMonthWon > 0
      ? Math.round(((thisMonthWon - lastMonthWon) / lastMonthWon) * 100)
      : null;

  return {
    thisMonthWon,
    lastMonthWon,
    momDeltaPct,
    pct,
    remaining,
    target: safeTarget,
  };
}

export function computeGoalProgress(wonRevenue: number, target: number) {
  const safeTarget = Math.max(1, target);
  const pct = Math.min(100, Math.round((wonRevenue / safeTarget) * 100));
  const remaining = Math.max(0, safeTarget - wonRevenue);
  return { pct, remaining, target: safeTarget };
}

export function computeMonthlyTrend(leads: Lead[], now: Date = new Date()) {
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return {
      key: `${d.getFullYear()}-${d.getMonth()}`,
      label: new Intl.DateTimeFormat("en-ZA", { month: "short" }).format(d),
      year: d.getFullYear(),
      month: d.getMonth(),
      value: 0,
      count: 0,
    };
  });

  leads.forEach((lead) => {
    const d = new Date(lead.created_at);
    const bucket = months.find(
      (m) => m.year === d.getFullYear() && m.month === d.getMonth()
    );
    if (bucket) {
      bucket.value += Number(lead.estimated_value || 0);
      bucket.count += 1;
    }
  });

  return months;
}

export function computeTopCompanies(leads: Lead[], limit = 5) {
  const totals: Record<string, { value: number; deals: number }> = {};
  leads.forEach((lead) => {
    const name = lead.business_name;
    if (!totals[name]) totals[name] = { value: 0, deals: 0 };
    totals[name].value += Number(lead.estimated_value || 0);
    totals[name].deals += 1;
  });

  return Object.entries(totals)
    .map(([name, info]) => ({ name, value: info.value, deals: info.deals }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

export function computeSources(leads: Lead[], limit = 5) {
  const counts: Record<string, number> = {};
  leads.forEach((lead) => {
    const key = lead.source || "Other";
    counts[key] = (counts[key] || 0) + 1;
  });

  const total = leads.length;
  return Object.entries(counts)
    .map(([name, count]) => ({
      name,
      count,
      pct: total > 0 ? Math.round((count / total) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((item, idx) => ({
      ...item,
      color: SOURCE_COLORS[idx % SOURCE_COLORS.length],
    }));
}

export function computePipelineFunnel(leads: Lead[]) {
  const total = leads.length;
  return PIPELINE_STAGES.map((stage, idx) => {
    const reachedCount = leads.filter(
      (l) => l.status !== "lost" && STAGE_RANK[l.status] >= idx
    ).length;
    const currentCount = leads.filter((l) => l.status === stage.key).length;
    const pct = total > 0 ? Math.round((reachedCount / total) * 100) : 0;
    return {
      key: stage.key,
      label: stage.label,
      color: stage.color,
      reachedCount,
      currentCount,
      pct,
    };
  });
}

export function computeLostReasons(leads: Lead[]) {
  const lostLeads = leads.filter((l) => l.status === "lost");
  const totalLost = lostLeads.length;
  const buckets = new Map<
    LostReason,
    { count: number; value: number }
  >();

  for (const lead of lostLeads) {
    const reason: LostReason = lead.lost_reason || "Other";
    const prev = buckets.get(reason) || { count: 0, value: 0 };
    buckets.set(reason, {
      count: prev.count + 1,
      value: prev.value + Number(lead.estimated_value || 0),
    });
  }

  return Array.from(buckets.entries())
    .map(([reason, info]) => ({
      reason,
      count: info.count,
      value: info.value,
      pct: totalLost > 0 ? Math.round((info.count / totalLost) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

export function computeFocusQueue(
  leads: Lead[],
  followUps: FollowUp[],
  now: Date = new Date(),
  limit = 4,
  activities: ActivityItem[] = [],
  includeStale = true
): FocusItem[] {
  const leadMap = new Map(leads.map((l) => [l.id, l]));
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  const items: FocusItem[] = [];
  const coveredLeads = new Set<string>();

  const openTasks = followUps
    .filter(
      (f) => !f.completed_at && new Date(f.due_at).getTime() <= endOfToday.getTime()
    )
    .sort((a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime());

  for (const task of openTasks) {
    const dueMs = new Date(task.due_at).getTime();
    const isOverdue = dueMs < startOfToday.getTime();
    const lead = leadMap.get(task.lead_id);
    items.push({
      id: `focus-task-${task.id}`,
      kind: isOverdue ? "overdue_task" : "today_task",
      leadId: task.lead_id,
      followUpId: task.id,
      title: task.title,
      businessName: task.business_name,
      subtitle: isOverdue
        ? `Overdue · ${formatShortDate(task.due_at)}`
        : "Due today",
      value: Number(lead?.estimated_value || 0),
    });
    coveredLeads.add(task.lead_id);
    if (items.length >= limit) return items;
  }

  const hotLeads = leads
    .filter(
      (l) =>
        l.temperature === "hot" &&
        l.status !== "won" &&
        l.status !== "lost" &&
        !coveredLeads.has(l.id)
    )
    .sort(
      (a, b) => Number(b.estimated_value || 0) - Number(a.estimated_value || 0)
    );

  for (const lead of hotLeads) {
    items.push({
      id: `focus-lead-${lead.id}`,
      kind: "stale_hot_lead",
      leadId: lead.id,
      title: `Follow up with ${lead.contact_person || lead.business_name}`,
      businessName: lead.business_name,
      subtitle: `Hot prospect · ${
        PIPELINE_STAGES.find((s) => s.key === lead.status)?.label || lead.status
      }`,
      value: Number(lead.estimated_value || 0),
    });
    coveredLeads.add(lead.id);
    if (items.length >= limit) return items;
  }

  if (includeStale) {
    const staleDeals = leads
      .filter(
        (l) =>
          !coveredLeads.has(l.id) &&
          isDealStale(l, followUps, activities, now, 7)
      )
      .sort(
        (a, b) => Number(b.estimated_value || 0) - Number(a.estimated_value || 0)
      );

    for (const lead of staleDeals) {
      const idle = getLeadIdleDays(lead, activities, now);
      items.push({
        id: `focus-stale-${lead.id}`,
        kind: "stale_deal",
        leadId: lead.id,
        title: `Revive stalled ${
          PIPELINE_STAGES.find((s) => s.key === lead.status)?.label.toLowerCase() ||
          "deal"
        }`,
        businessName: lead.business_name,
        subtitle: `No touch in ${idle}d · No task`,
        value: Number(lead.estimated_value || 0),
        staleDays: idle,
      });
      if (items.length >= limit) break;
    }
  }

  return items;
}

export function computeDailyProgress(
  followUps: FollowUp[],
  now: Date = new Date()
) {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  const completedToday = followUps.filter((f) => {
    if (!f.completed_at) return false;
    const ms = new Date(f.completed_at).getTime();
    return ms >= startOfToday.getTime() && ms <= endOfToday.getTime();
  }).length;

  const remainingDue = followUps.filter(
    (f) => !f.completed_at && new Date(f.due_at).getTime() <= endOfToday.getTime()
  ).length;

  const totalToday = completedToday + remainingDue;
  const pct =
    totalToday > 0 ? Math.round((completedToday / totalToday) * 100) : 100;

  return { completedToday, remainingDue, totalToday, pct };
}

export function filterWonArchive(
  leads: Lead[],
  showAllWon: boolean,
  now: Date = new Date()
): { visibleLeads: Lead[]; archivedWonCount: number } {
  if (showAllWon) {
    return { visibleLeads: leads, archivedWonCount: 0 };
  }
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - 30);
  const cutoffMs = cutoff.getTime();

  let archivedWonCount = 0;
  const visibleLeads = leads.filter((lead) => {
    if (lead.status !== "won") return true;
    const refDate = lead.closed_at || lead.created_at;
    const isRecent = new Date(refDate).getTime() >= cutoffMs;
    if (!isRecent) {
      archivedWonCount += 1;
      return false;
    }
    return true;
  });

  return { visibleLeads, archivedWonCount };
}

export function paginateItems<T>(
  items: T[],
  page: number,
  pageSize: number
): { pageItems: T[]; totalPages: number; currentPage: number } {
  const safeSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(items.length / safeSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const start = (currentPage - 1) * safeSize;
  return {
    pageItems: items.slice(start, start + safeSize),
    totalPages,
    currentPage,
  };
}

export function calculateQuoteTotal(lineItems: QuoteLineItem[]): number {
  return lineItems.reduce(
    (sum, item) =>
      sum +
      Math.max(0, Number(item.unit_price || 0)) *
        Math.max(0, Number(item.quantity || 0)),
    0
  );
}

export function getExpiringQuotes(
  quotes: Quote[],
  now: Date = new Date(),
  withinDays = 7
): Quote[] {
  const startMs = now.getTime() - 86400000;
  const endMs = now.getTime() + withinDays * 86400000;
  return quotes.filter((q) => {
    if (q.status !== "sent" && q.status !== "draft") return false;
    if (!q.valid_until) return false;
    const ms = new Date(q.valid_until).getTime();
    return ms >= startMs && ms <= endMs;
  });
}

function escapeCsvCell(val: string | number | null | undefined): string {
  const str = String(val ?? "");
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function leadsToCsv(leads: Lead[]): string {
  const headers = [
    "Business Name",
    "Contact Person",
    "Email",
    "Phone",
    "Type",
    "Temperature",
    "Stage",
    "Estimated Value",
    "Source",
    "Owner",
  ];
  const rows = leads.map((l) =>
    [
      l.business_name,
      l.contact_person,
      l.email,
      l.phone,
      l.business_type,
      l.temperature,
      l.status,
      l.estimated_value,
      l.source,
      l.owner,
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  return [headers.join(","), ...rows].join("\n");
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseLeadsCsv(
  csvText: string,
  defaultOwner = "Guest preview"
): Omit<Lead, "id" | "created_at">[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const firstCols = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader =
    firstCols.some((c) => c.includes("business") || c.includes("company")) &&
    lines.length > 1;
  const dataLines = hasHeader ? lines.slice(1) : lines;

  const leads: Omit<Lead, "id" | "created_at">[] = [];
  for (const line of dataLines) {
    const cols = splitCsvLine(line);
    const rawBusiness = (cols[0] || "").trim();
    if (!rawBusiness) continue;
    const businessName = toSmartTitleCase(rawBusiness);
    const normalizedEmail = cols[2] ? formatEmailInput(cols[2]) : "";
    const emailDerived = normalizedEmail
      ? deriveProfileFromEmail(normalizedEmail)
      : { contactSuggestion: "", businessSuggestion: "" };
    const contactPerson =
      toSmartTitleCase(cols[1] || "") || emailDerived.contactSuggestion || null;
    const formattedPhone = cols[3] ? formatZaPhone(cols[3]) : null;
    const rawType = (cols[4] || "").trim();
    const businessType =
      (rawType ? toSmartTitleCase(rawType) : "") ||
      inferBusinessType(businessName) ||
      "Hospitality";

    const rawTemp = (cols[5] || "warm").toLowerCase();
    const temperature: LeadTemperature =
      rawTemp === "hot" || rawTemp === "cold" ? rawTemp : "warm";
    const rawStage = (cols[6] || "new").toLowerCase();
    const status: StageKey =
      rawStage === "contacted" ||
      rawStage === "quoted" ||
      rawStage === "negotiation" ||
      rawStage === "won" ||
      rawStage === "lost"
        ? rawStage
        : "new";
    const estimatedValue = Math.max(
      0,
      Number(String(cols[7] || "0").replace(/[^0-9.]/g, "")) || 0
    );

    leads.push({
      business_name: businessName,
      contact_person: contactPerson,
      email: normalizedEmail || null,
      phone: formattedPhone,
      business_type: businessType,
      products_needed: null,
      temperature,
      status,
      estimated_value: estimatedValue,
      source: toSmartTitleCase(cols[8] || "") || "CSV import",
      notes: "Imported via CSV",
      owner: toSmartTitleCase(cols[9] || "") || defaultOwner,
    });
  }
  return leads;
}
