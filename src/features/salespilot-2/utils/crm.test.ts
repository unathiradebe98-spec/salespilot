import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateQuoteTotal,
  computeDailyProgress,
  computeFocusQueue,
  computeGoalProgress,
  computeKpis,
  computeLostReasons,
  computeMonthlyTrend,
  computeMonthlyWonProgress,
  computePipelineFunnel,
  computeSources,
  computeTopCompanies,
  filterLeads,
  filterWonArchive,
  formatZar,
  getExpiringQuotes,
  getInitials,
  isDealStale,
  leadsToCsv,
  paginateItems,
  parseLeadsCsv,
  sortLeads,
} from "./crm";
import { getWorkspaceStorageKey } from "./storage";
import type { ActivityItem, FollowUp, Lead, Quote } from "../types/crm";

const NOW = new Date("2026-12-12T10:00:00Z");

const SAMPLE_LEADS: Lead[] = [
  {
    id: "1",
    business_name: "Summit Serviced Apartments",
    contact_person: "Kagiso Ndlovu",
    phone: "+27 11 450 2210",
    email: "kagiso@summitstays.co.za",
    business_type: "Hotel",
    products_needed: "Cotton sheets",
    temperature: "hot",
    status: "won",
    estimated_value: 46200,
    source: "Website",
    notes: null,
    owner: "Guest preview",
    closed_at: "2026-12-04T09:00:00Z",
    created_at: "2026-12-04T09:00:00Z",
  },
  {
    id: "2",
    business_name: "Müller Hospitality Group",
    contact_person: "Lukas Müller",
    phone: "+27 21 880 1120",
    email: "lukas@muller.co.za",
    business_type: "Hotel",
    products_needed: "Room linen",
    temperature: "hot",
    status: "quoted",
    estimated_value: 28500,
    source: "Referral",
    notes: null,
    owner: "Guest preview",
    created_at: "2026-11-18T09:00:00Z",
  },
  {
    id: "3",
    business_name: "Nala Stays",
    contact_person: "Zanele Khumalo",
    phone: null,
    email: "zanele@nalastays.co.za",
    business_type: "Guesthouse",
    products_needed: "Duvet inners",
    temperature: "warm",
    status: "new",
    estimated_value: 12600,
    source: "Website",
    notes: null,
    owner: "Thabo Mokoena",
    created_at: "2026-09-10T09:00:00Z",
  },
  {
    id: "4",
    business_name: "Cape Point Boutique Villas",
    contact_person: "David Jacobs",
    phone: null,
    email: null,
    business_type: "Property group",
    products_needed: null,
    temperature: "hot",
    status: "won",
    estimated_value: 38900,
    source: "Website",
    notes: null,
    owner: "Guest preview",
    closed_at: "2026-11-10T09:00:00Z",
    created_at: "2026-07-10T09:00:00Z",
  },
  {
    id: "5",
    business_name: "Hermanus Ocean Suites",
    contact_person: "André Marais",
    phone: null,
    email: null,
    business_type: "Guesthouse",
    products_needed: null,
    temperature: "cold",
    status: "lost",
    lost_reason: "Price",
    estimated_value: 15400,
    source: "Prospecting",
    notes: null,
    owner: "Thabo Mokoena",
    closed_at: "2026-11-20T09:00:00Z",
    created_at: "2026-10-01T09:00:00Z",
  },
];

const SAMPLE_TASKS: FollowUp[] = [
  {
    id: "t1",
    lead_id: "2",
    business_name: "Müller Hospitality Group",
    title: "Follow up on quotation",
    notes: null,
    due_at: "2026-12-11T14:00:00Z",
    completed_at: null,
  },
  {
    id: "t2",
    lead_id: "1",
    business_name: "Summit Serviced Apartments",
    title: "Confirm invoice",
    notes: null,
    due_at: "2026-12-12T08:00:00Z",
    completed_at: "2026-12-12T09:30:00Z",
  },
  {
    id: "t3",
    lead_id: "3",
    business_name: "Nala Stays",
    title: "Send catalogue",
    notes: null,
    due_at: "2026-12-20T09:00:00Z",
    completed_at: null,
  },
];

test("formatZar formats South African Rand without decimals", () => {
  const formatted = formatZar(46200);
  assert.match(formatted, /R\s?46[\s,]200/);
});

test("getInitials derives two uppercase initials cleanly", () => {
  assert.equal(getInitials("Unathi Radebe"), "UR");
  assert.equal(getInitials("salespilot@demo.co.za"), "SD");
  assert.equal(getInitials(""), "SP");
});

test("filterLeads applies search, temperature, owner, and date range together", () => {
  const hot = filterLeads(SAMPLE_LEADS, { temperature: "hot", now: NOW });
  assert.equal(hot.length, 3);

  const search = filterLeads(SAMPLE_LEADS, { search: "müller", now: NOW });
  assert.equal(search.length, 1);
  assert.equal(search[0].id, "2");

  const monthOnly = filterLeads(SAMPLE_LEADS, { dateRange: "month", now: NOW });
  assert.equal(monthOnly.length, 1);
  assert.equal(monthOnly[0].id, "1");

  const mine = filterLeads(SAMPLE_LEADS, {
    onlyMine: true,
    ownerName: "Thabo Mokoena",
    now: NOW,
  });
  assert.equal(mine.length, 2);
});

test("computeKpis accurately calculates active pipeline, won revenue, and due tasks", () => {
  const kpis = computeKpis(SAMPLE_LEADS, SAMPLE_TASKS, NOW);
  assert.equal(kpis.openDeals, 2);
  assert.equal(kpis.pipelineValue, 28500 + 12600);
  assert.equal(kpis.wonRevenue, 46200 + 38900);
  assert.equal(kpis.tasksDue, 1);
  assert.equal(kpis.overdueCount, 1);
});

test("computeMonthlyWonProgress tracks current month won vs prior month delta", () => {
  const progress = computeMonthlyWonProgress(SAMPLE_LEADS, 150000, NOW);
  assert.equal(progress.thisMonthWon, 46200);
  assert.equal(progress.lastMonthWon, 38900);
  assert.equal(progress.pct, 31);
  assert.equal(progress.momDeltaPct, 19);
});

test("computeMonthlyTrend returns 6 ordered months with summed values", () => {
  const trend = computeMonthlyTrend(SAMPLE_LEADS, NOW);
  assert.equal(trend.length, 6);
  assert.equal(trend[trend.length - 1].value, 46200);
  assert.equal(trend[trend.length - 2].value, 28500);
});

test("computeTopCompanies and computeSources sort descending", () => {
  const top = computeTopCompanies(SAMPLE_LEADS, 2);
  assert.equal(top[0].name, "Summit Serviced Apartments");
  assert.equal(top[1].name, "Cape Point Boutique Villas");

  const sources = computeSources(SAMPLE_LEADS);
  assert.equal(sources[0].name, "Website");
  assert.equal(sources[0].count, 3);
  assert.equal(sources[0].pct, 60);
});

test("computePipelineFunnel and computeLostReasons compute stage conversion and lost insights", () => {
  const funnel = computePipelineFunnel(SAMPLE_LEADS);
  assert.equal(funnel.length, 5);
  assert.equal(funnel[0].reachedCount, 4);
  assert.equal(funnel[4].reachedCount, 2);

  const lost = computeLostReasons(SAMPLE_LEADS);
  assert.equal(lost.length, 1);
  assert.equal(lost[0].reason, "Price");
  assert.equal(lost[0].value, 15400);
  assert.equal(lost[0].pct, 100);
});

test("isDealStale detects active deals idle 7+ days with no open task", () => {
  const staleLead: Lead = {
    ...SAMPLE_LEADS[1],
    id: "stale-1",
    created_at: "2026-11-01T10:00:00Z",
  };
  const acts: ActivityItem[] = [];
  assert.equal(isDealStale(staleLead, SAMPLE_TASKS, acts, NOW, 7), true);
  // Lead 2 has open task t1 so should not be flagged stale
  assert.equal(isDealStale(SAMPLE_LEADS[1], SAMPLE_TASKS, acts, NOW, 7), false);
});

test("computeFocusQueue prioritizes overdue tasks before hot untouched leads", () => {
  const queue = computeFocusQueue(SAMPLE_LEADS, SAMPLE_TASKS, NOW);
  assert.equal(queue.length, 1);
  assert.equal(queue[0].kind, "overdue_task");
  assert.equal(queue[0].followUpId, "t1");
});

test("computeDailyProgress tracks completed today vs remaining due", () => {
  const prog = computeDailyProgress(SAMPLE_TASKS, NOW);
  assert.equal(prog.completedToday, 1);
  assert.equal(prog.remainingDue, 1);
  assert.equal(prog.totalToday, 2);
  assert.equal(prog.pct, 50);
});

test("computeGoalProgress computes target attainment percentage and remaining ZAR", () => {
  const goal = computeGoalProgress(100000, 150000);
  assert.equal(goal.pct, 67);
  assert.equal(goal.remaining, 50000);
});

test("filterWonArchive hides Won deals older than 30 days unless toggled", () => {
  const { visibleLeads, archivedWonCount } = filterWonArchive(
    SAMPLE_LEADS,
    false,
    NOW
  );
  assert.equal(archivedWonCount, 1);
  assert.equal(visibleLeads.some((l) => l.id === "4"), false);

  const all = filterWonArchive(SAMPLE_LEADS, true, NOW);
  assert.equal(all.archivedWonCount, 0);
  assert.equal(all.visibleLeads.length, SAMPLE_LEADS.length);
});

test("sortLeads, paginateItems, and calculateQuoteTotal work accurately", () => {
  const sorted = sortLeads(SAMPLE_LEADS, "estimated_value", "desc");
  assert.equal(sorted[0].id, "1");
  assert.equal(sorted[sorted.length - 1].id, "3");

  const page2 = paginateItems([1, 2, 3, 4, 5], 2, 2);
  assert.deepEqual(page2.pageItems, [3, 4]);
  assert.equal(page2.totalPages, 3);

  const total = calculateQuoteTotal([
    { product_id: "p1", name: "Sheets", unit_price: 1299, quantity: 10 },
    { product_id: "p2", name: "Towels", unit_price: 350, quantity: 4 },
  ]);
  assert.equal(total, 14390);
});

test("leadsToCsv and parseLeadsCsv round-trip and auto-format messy rows", () => {
  const csv = leadsToCsv(SAMPLE_LEADS.slice(0, 2));
  const parsed = parseLeadsCsv(csv, "Unathi");
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].business_name, "Summit Serviced Apartments");
  assert.equal(parsed[0].estimated_value, 46200);
  assert.equal(parsed[1].business_name, "Müller Hospitality Group");

  const messy = parseLeadsCsv(
    "karoo safari lodge,,THANDI.MOLEFE@KAROO.CO.ZA,0821234567,,hot,new,32000,",
    "Unathi"
  );
  assert.equal(messy.length, 1);
  assert.equal(messy[0].business_name, "Karoo Safari Lodge");
  assert.equal(messy[0].contact_person, "Thandi Molefe");
  assert.equal(messy[0].email, "thandi.molefe@karoo.co.za");
  assert.equal(messy[0].phone, "+27 82 123 4567");
  assert.equal(messy[0].business_type, "Lodge");
});

test("getExpiringQuotes and getWorkspaceStorageKey behave deterministically", () => {
  const quotes: Quote[] = [
    {
      id: "q1",
      lead_id: "2",
      business_name: "Müller Hospitality Group",
      quote_number: "SP-1048",
      status: "sent",
      total: 28500,
      valid_until: "2026-12-15T09:00:00Z",
      created_at: "2026-12-01T09:00:00Z",
    },
    {
      id: "q2",
      lead_id: "1",
      business_name: "Summit",
      quote_number: "SP-1040",
      status: "accepted",
      total: 46200,
      valid_until: "2026-12-13T09:00:00Z",
      created_at: "2026-12-01T09:00:00Z",
    },
  ];
  const exp = getExpiringQuotes(quotes, NOW, 7);
  assert.equal(exp.length, 1);
  assert.equal(exp[0].quote_number, "SP-1048");
  assert.equal(
    getWorkspaceStorageKey("Unathi@Demo.co.za"),
    "salespilot.workspace.v2.unathi@demo.co.za"
  );
});
