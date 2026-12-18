"use client";
import { useEffect, useState, useRef, useMemo, FormEvent } from "react";
import {
  House,
  Users,
  Heart,
  Package,
  CalendarCheck,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import SignOut from "../sign-out";
import PackageImportPanel from "./package-import-panel";
import { ApprovedFrame, ApprovedHome, ApprovedSecondary } from "./approved-home";
import DailyQuote from "./daily-quote";
import InstallEntry from "@/app/install-entry";
import "./pilot.css";
import { historyRows, requestActions, wishlistRows } from "./permission-policy";
import { QUEUE_COLUMNS, EVENT_COLUMNS } from "./read-columns";
import { RANKING_SUMMARY_LIMIT, CUSTOMER_CARD_BATCH, filterCustomers, byId } from "./workspace-list-model";
type Rank = { handle: string; weekly: number; xp: number };
type Space = { id: string; name: string; role: string };
type Lead = { id: string; business_name: string; phone: string | null; email: string | null };
const needsDirectory = (title: string) => ["New customer", "One-time request", "Task", "Log activity"].includes(title);
type Product = {
  id: string;
  name: string;
  sku: string;
  unit_price: number;
  promo_start: string;
  promo_end: string;
  promo_price: number;
  in_stock: boolean;
};
type RequestRow = {
  id: string;
  lead_id: string;
  product_id: string;
  price: number;
  channel: string;
  reason: string;
  review_by: string;
  readiness: string;
  state: string;
  budget: number;
  closed_at?: string | null;
};
type Task = { id: string; title: string; due_at: string; lead_id: string };
type Log = {
  id: string;
  lead_id: string;
  kind: string;
  created_at: string;
  note: string;
  amount: number;
  actor: string;
};
const tabs = ["Today", "Customers", "Wishlist", "Products", "Tasks"];
const icons = [House, Users, Heart, Package, CalendarCheck];
const day = (offset = 0) =>
  new Date(Date.now() + 7200000 + offset * 86400000).toISOString().slice(0, 10);
const rand = (n: number) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(
    n,
  );
const productName = (p?: Product) =>
  p ? p.name + (p.sku ? " · " + p.sku : "") : "Unavailable product";
const offer = (p: Product) => p.promo_start <= day() && p.promo_end >= day();
const channels = ["Call", "WhatsApp", "Email"];
const reasons = ["Promotion", "Price drop", "Budget", "Back in stock"];
const kinds = [
  "Visit",
  "Sale",
  "Complaint",
  "Privacy concern",
  "Stop contact",
  "Access",
  "Correction",
  "Deletion review",
];
class RefreshRequiredError extends Error {}

export default function Pilot({
  user,
  space,
  spaces,
  catalogueEnabled = false,
  approvedLayout = false,
}: {
  user: string;
  space: Space;
  spaces: Space[];
  catalogueEnabled?: boolean;
  approvedLayout?: boolean;
}) {
  const [db] = useState(() => createClient());
  const org = space.id,
    manager = ["owner", "admin"].includes(space.role);
  const [tab, setTab] = useState(0),
    [form, setForm] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [loaded, setLoaded] = useState(false);
  const [people, P] = useState<Lead[]>([]),
    [directoryFull, setDirectoryFull] = useState(false),
    [products, D] = useState<Product[]>([]),
    [customerCount, setCustomerCount] = useState(0),
    [queue, Q] = useState<RequestRow[]>([]),
    [tasks, T] = useState<Task[]>([]),
    [logs, L] = useState<Log[]>([]);
  const [lead, A] = useState(""),
    [product, B] = useState(""),
    [reason, R] = useState(reasons[0]),
    [channel, C] = useState(channels[0]),
    [kind, K] = useState("Visit"),
    [search, S] = useState(""),
    [target, G] = useState(20),
    [visits, V] = useState(0),
    [filter, F] = useState("Open");
  const [newCustomerId,setNewCustomerId]=useState("");
  const [customerCardLimit, setCustomerCardLimit] = useState(CUSTOMER_CARD_BATCH);
  const [contact, H] = useState(""),
    [reviewedDestination, setReviewedDestination] = useState<string | null>(null),
    [selected, J] = useState("");
  const [alias, setAlias] = useState(""),
    [listed, setListed] = useState(false);
  const [board, setBoard] = useState<Rank[]>([]);
  const [rankingDetails, setRankingDetails] = useState<Rank[] | null>(null);
  const lock = useRef(false);
  const historySequence = useRef(0);
  const reviewSequence = useRef(0);
  const [history, setHistory] = useState<RequestRow[]>([]);
  const [historyNames, setHistoryNames] = useState<Lead[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const peopleById = useMemo(()=>byId(people), [people]);
  const historyNamesById = useMemo(()=>byId(historyNames), [historyNames]);
  const productsById = useMemo(()=>byId(products), [products]);
  const filteredCustomers = useMemo(()=>filterCustomers(people,search),[people,search]);
  const person = peopleById.get(lead),
    item = productsById.get(product);
  const name = (id: string) => peopleById.get(id)?.business_name || "Customer";
  const ready = wishlistRows(queue, "Ready");
  const byOrg = (table: string, cols: string) =>
    db.from(table).select(cols).eq("organization_id", org);
  async function loadHistory() {
    const sequence = ++historySequence.current;
    setHistoryLoading(true);
    setHistoryError("");
    setHistoryLoaded(false);
    setHistory([]);
    setHistoryNames([]);
    try {
      const { data, error } = await byOrg("pilot_queue", QUEUE_COLUMNS).neq("state", "Open").order("closed_at", { ascending: false }).limit(100);
      if (error) throw Error("Could not load permission history. Refresh to retry.");
      const rows = historyRows((data || []) as unknown as RequestRow[]);
      const names = await summaryNames(rows.map(row=>row.lead_id));
      if (sequence !== historySequence.current) return;
      const membership = await membershipQuery();
      if (sequence !== historySequence.current) return;
      if (membership.error || !membership.data || membership.data.role !== space.role) {
        clearUnverifiedWorkspace();
        return setMessage("Workspace access changed. Reload this page or sign in again.");
      }
      setHistoryNames(names);
      setHistory(rows);
      setHistoryLoaded(true);
    } catch {
      if (sequence === historySequence.current) setHistoryError("Could not load permission history. Refresh to retry.");
    } finally {
      if (sequence === historySequence.current) setHistoryLoading(false);
    }
  }
  function invalidateReview() {
    ++reviewSequence.current;
    H("");
    setReviewedDestination(null);
  }
  function clearUnverifiedWorkspace() {
    // Never leave customer details or action buttons from a failed refresh visible.
    invalidateReview();
    ++historySequence.current;
    setLoaded(false); setNewCustomerId("");
    setForm("");
    P([]); setDirectoryFull(false); setCustomerCount(0); D([]); Q([]); T([]); L([]);
    setHistory([]); setHistoryNames([]); setHistoryLoaded(false); setHistoryLoading(false);
    setHistoryError("");
    setBoard([]); setRankingDetails(null); setAlias(""); setListed(false); V(0); G(20);
    setCustomerCardLimit(CUSTOMER_CARD_BATCH);
    A(""); B(""); J(""); S("");
  }
  function rankingsQuery(full: boolean) {
    const query = db.from("pilot_board").select("handle,weekly,xp")
      .order("weekly", { ascending: false })
      .order("xp", { ascending: false })
      .order("handle");
    // Keep the existing full-board provider cap only inside its actual view.
    return full ? query : query.limit(RANKING_SUMMARY_LIMIT);
  }
  function membershipQuery() {
    return db.from("memberships").select("role").eq("organization_id", org).eq("user_id", user).maybeSingle();
  }
  function requireMembership(membership: {data: {role: string} | null}) {
    if (!membership.data || membership.data.role !== space.role)
      throw Error("Workspace access changed. Reload this page or sign in again.");
  }
  async function loadRankingDetails() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    invalidateReview();
    setRankingDetails(null);
    try {
      const [rankings, membership] = await Promise.all([rankingsQuery(true), membershipQuery()]);
      if (rankings.error || membership.error) throw Error("Could not load workspace. Check your connection or sign in again.");
      requireMembership(membership);
      setRankingDetails(rankings.data || []);
      setBoard((rankings.data || []).slice(0,RANKING_SUMMARY_LIMIT));
    } catch (error) {
      clearUnverifiedWorkspace();
      setMessage(error instanceof Error ? error.message : "Could not load workspace. Check your connection or sign in again.");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  function directoryQuery(full: boolean) {
    return db.from("leads").select(full ? "id,business_name,phone,email" : "id,business_name", approvedLayout ? {count:"exact"} : undefined)
      .eq("organization_id", org).order("business_name").order("id").limit(1000);
  }
  async function summaryNames(ids: string[]): Promise<Lead[]> {
    const distinct = [...new Set(ids.filter(Boolean))];
    if (!distinct.length) return [];
    // One bounded URL, no fan-out per customer. At high reference counts,
    // preserve the previous 1,000-label limit instead of issuing many reads.
    const query = distinct.length <= 100
      ? db.from("leads").select("id,business_name").eq("organization_id", org).in("id", distinct).limit(100)
      : directoryQuery(false);
    const {data,error} = await query;
    if (error) throw Error("Could not load workspace. Check your connection or sign in again.");
    return ((data || []) as Lead[]).map(({id,business_name})=>({id,business_name,phone:null,email:null}));
  }
  function acceptDirectory(data: unknown, count: number | null, full: boolean) {
    // A summary is never treated as a complete contact record. Keep the
    // original directory cap and explicitly gate every contact-dependent form.
    const rows = (data || []) as Lead[];
    P(full ? rows : rows.map(({id,business_name})=>({id,business_name,phone:null,email:null})));
    setCustomerCount(count ?? rows.length);
    setDirectoryFull(full);
  }
  async function loadCustomerDirectory() {
    if (lock.current || directoryFull) return;
    lock.current = true;
    setBusy(true);
    invalidateReview();
    try {
      const [directory, membership] = await Promise.all([directoryQuery(true), membershipQuery()]);
      if (directory.error || membership.error) throw Error("Could not load workspace. Check your connection or sign in again.");
      requireMembership(membership);
      acceptDirectory(directory.data, directory.count, true);
    } catch (error) {
      clearUnverifiedWorkspace();
      setMessage(error instanceof Error ? error.message : "Could not load workspace. Check your connection or sign in again.");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  async function refresh(fullRanking = false, fullDirectory = tab === 1 || needsDirectory(form)) {
    const results = await Promise.all([
      fullDirectory ? directoryQuery(true) : db.from("leads").select("id",{count:"exact",head:true}).eq("organization_id",org),
      byOrg(
        "products",
        "id,name,sku,unit_price,promo_start,promo_end,promo_price,in_stock",
      )
        .eq("active", true)
        .order("name")
        .limit(1000),
      byOrg("pilot_queue", QUEUE_COLUMNS).eq("state", "Open").order("review_by").limit(1000),
      byOrg("follow_ups", "id,title,due_at,lead_id")
        .is("completed_at", null)
        .order("due_at")
        .limit(300),
      byOrg("pilot_events", EVENT_COLUMNS)
        .order("created_at", { ascending: false })
        .limit(100),
      byOrg("pilot_goals", "target").eq("user_id", user).maybeSingle(),
      db
        .from("pilot_events")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", org)
        .eq("actor", user)
        .eq("kind", "Visit")
        .gte("created_at", day() + "T00:00:00+02:00")
        .lt("created_at", day(1) + "T00:00:00+02:00"),
      db
        .from("pilot_identity")
        .select("alias,listed")
        .eq("user_id", user)
        .maybeSingle(),
      rankingsQuery(fullRanking),
      membershipQuery(),
    ]);
    if (results.some((r) => r.error))
      throw Error(
        "Could not load workspace. Check your connection or sign in again.",
      );
    const [a, b, c, d, e, g, v, identity, ranks, membership] = results;
    requireMembership(membership);
    let directoryData: unknown = a.data;
    let directoryCount = a.count;
    if (!fullDirectory) {
      const referenced = ([...(c.data || []), ...(d.data || []), ...(e.data || [])] as unknown as {lead_id:string}[]).map(row=>row.lead_id);
      if (a.count === null) {
        // Some intermediaries may not expose Content-Range. Retain the
        // former loaded-count fallback rather than block the workspace.
        const fallback = await directoryQuery(false);
        if (fallback.error) throw Error("Could not load workspace. Check your connection or sign in again.");
        directoryData = fallback.data;
        directoryCount = fallback.count ?? fallback.data?.length ?? 0;
      } else {
        directoryData = await summaryNames(referenced);
      }
      if (referenced.length || a.count === null) {
        const current = await membershipQuery();
        if (current.error) throw Error("Could not load workspace. Check your connection or sign in again.");
        requireMembership(current);
      }
    }
    setAlias(identity.data?.alias || "");
    setListed(!!identity.data?.listed);
    setBoard((ranks.data || []).slice(0,RANKING_SUMMARY_LIMIT));
    setRankingDetails(fullRanking ? (ranks.data || []) : null);
    acceptDirectory(directoryData, directoryCount, fullDirectory);
    D(b.data as unknown as Product[]);
    Q(c.data as unknown as RequestRow[]);
    T(d.data as unknown as Task[]);
    L(e.data as unknown as Log[]);
    G((g.data as any)?.target || 20);
    V(v.count || 0);
    setLoaded(true);
    if (tab === 2 && filter === "History") await loadHistory();
  }
  async function run(fn?: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    invalidateReview();
    let saved = false;
    let refreshing = false;
    try {
      if (fn) {
        await fn();
        saved = true;
        setForm("");
        setMessage("Saved");
      }
      refreshing = true;
      await refresh(!fn && form === "Global leaderboard", fn ? (tab === 1 || form === "New customer") : undefined);
    } catch (e) {
      if (refreshing || e instanceof RefreshRequiredError) clearUnverifiedWorkspace();
      setMessage(
        (saved ? "Saved. Refresh before continuing. " : "") +
          (e instanceof Error ? e.message : "Please refresh and try again."),
      );
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  useEffect(() => {
    void run();
    const hide = () => invalidateReview();
    document.addEventListener("visibilitychange", hide);
    const { data } = db.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (session && session.user.id !== user)) {
        invalidateReview();
        location.replace("/");
      }
    });
    return () => {
      ++reviewSequence.current;
      ++historySequence.current;
      document.removeEventListener("visibilitychange", hide);
      data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (!contact) return;
    const timeout = setTimeout(invalidateReview, 60000);
    return () => clearTimeout(timeout);
  }, [contact]);
  function go(i: number) {
    if (lock.current) return;
    setTab(i);
    setForm("");
    if (loaded) setMessage("");
    invalidateReview();
    S("");
    setCustomerCardLimit(CUSTOMER_CARD_BATCH);
    setRankingDetails(null);
    F("Open");
    if (i === 1 && loaded) void loadCustomerDirectory();
    window.scrollTo(0, 0);
  }
  function open(title: string, id = "", sku = "") {
    if (lock.current) return;
    A(id);
    B(sku);
    K("Visit");
    R(reasons[0]);
    C(channels[0]);
    setMessage("");
    invalidateReview();
    setForm(title);
    setRankingDetails(null);
    if (title === "Global leaderboard") void loadRankingDetails();
    else if (needsDirectory(title)) void loadCustomerDirectory();
    window.scrollTo(0, 0);
  }
  async function check(
    result: PromiseLike<{ error: { code: string; message?: string } | null }>,
  ) {
    let error: { code: string; message?: string } | null;
    try { ({ error } = await result); }
    catch { throw new RefreshRequiredError("Save could not be confirmed. Refresh before retrying."); }
    if (error?.code === "23505")
      throw Error("Already in use. Check the existing request, SKU or username.");
    // An explicit constraint rejection in an input form is not an ambiguous
    // save: preserve the entered values for correction. Permission actions
    // instead require a fresh view before attempting any change.
    if (error?.code === "23514" && form &&
        !["Retry later", "Withdraw request"].includes(form))
      throw Error("Unable to save. Check the entered details before retrying.");
    if (error)
      throw new RefreshRequiredError(
        error.code === "P0001" && error.message === "Contact is stopped for this destination"
          ? "Contact is stopped for this phone or email in this workspace. Refresh before continuing."
          : "Save could not be confirmed. Check permission, dates, price, contact details and workspace access. Refresh before retrying.",
      );
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!loaded || (needsDirectory(form) && !directoryFull)) return;
    const f = new FormData(e.currentTarget),
      str = (key: string) => String(f.get(key) || "").trim(),
      n = (key: string) => Number(str(key)),
      base = { organization_id: org },
      who = { ...base, lead_id: lead };
    void run(async () => {
      if (["One-time request","Task","Log activity"].includes(form) && !peopleById.has(lead))
        throw Error("Choose a customer from the loaded directory.");
      switch (form) {
        case "New customer": {
          if (!str("name") || !(str("email") || str("phone")))
            throw Error("Add a name and one contact method.");
          if (
            people.some(
              (p) =>
                (str("phone") &&
                  p.phone?.replace(/\D/g, "").replace(/^27/, "0") ===
                    str("phone").replace(/\D/g, "").replace(/^27/, "0")) ||
                (str("email") &&
                  p.email?.toLowerCase() === str("email").toLowerCase()),
            )
          )
            throw Error("This contact already exists. Search Customers first.");
          const created = await db.from("leads").insert({
            ...base, business_name: str("name"), phone: str("phone") || null,
            email: str("email") || null, created_by:user
          }).select("id").single().then(result=>result,()=>{throw new RefreshRequiredError("Save could not be confirmed. Refresh before retrying.")});
          await check(Promise.resolve(created));
          if (!created.data?.id) throw new RefreshRequiredError("Save could not be confirmed. Refresh before retrying.");
          setNewCustomerId(created.data.id);
          setTab(1);
          S("");
          setCustomerCardLimit(CUSTOMER_CARD_BATCH);
          break;
        }
        case "New product":
          if (!str("name") || !str("sku")) throw Error("Enter a name and SKU.");
          await check(
            db
              .from("products")
              .insert({
                ...base,
                name: str("name"),
                sku: str("sku"),
                unit_price: n("price"),
                in_stock: f.has("stock"),
              }),
          );
          break;
        case "Edit offer":
          await check(
            db
              .from("products")
              .update({
                unit_price: n("price"),
                promo_price: str("promo") ? n("promo") : null,
                promo_start: str("promo") ? str("start") : null,
                promo_end: str("promo") ? str("end") : null,
                in_stock: f.has("stock"),
              })
              .eq("id", product)
              .eq("organization_id", org)
              .select("id")
              .single(),
          );
          setTab(2);
          F("Ready");
          break;
        case "One-time request":
          await check(
            db
              .from("pilot_requests")
              .insert({
                ...who,
                product_id: product,
                channel,
                reason,
                source: str("source"),
                review_by: str("date"),
                confirmed: f.has("ok"),
                budget: reason === "Budget" ? n("budget") : null,
              }),
          );
          setTab(2);
          F("Open");
          break;
        case "Log activity":
          await check(
            db
              .from("pilot_events")
              .insert({
                ...who,
                kind,
                note: str("note"),
                ...(kind === "Sale"
                  ? { product_id: product, amount: n("amount") }
                  : {}),
              }),
          );
          break;
        case "Task":
          await check(
            db
              .from("follow_ups")
              .insert({
                ...who,
                created_by: user,
                assigned_to: user,
                title: str("title"),
                due_at: str("time") + ":00+02:00",
              }),
          );
          setTab(4);
          break;
        case "Global leaderboard":
          await check(
            db
              .from("pilot_identity")
              .upsert({
                user_id: user,
                alias: str("alias"),
                listed: f.has("listed"),
              }),
          );
          break;
        case "Daily goal":
          await check(
            db
              .from("pilot_goals")
              .upsert({ ...base, user_id: user, target: n("target") }),
          );
          break;
        case "Retry later":
          await change(selected, { retry_on: str("date") });
          break;
        case "Withdraw request":
          await change(selected, { state: "Withdrawn" });
          break;
      }
    });
  }
  const change = (id: string, values: object) =>
    check(
      db
        .from("pilot_requests")
        .update(values)
        .eq("organization_id", org)
        .eq("id", id)
        .eq("state", "Open")
        .select("id")
        .single(),
    );
  async function reveal(r: RequestRow) {
    if (!loaded || lock.current || !requestActions(r).review) return;
    invalidateReview();
    const sequence = reviewSequence.current;
    setMessage("");
    try {
      // Only retrieve the exact destination on request, then recheck the
      // latest queue state/price before displaying it. Never use a stale
      // directory contact as the reviewed destination.
      const [destination, membership] = await Promise.all([
        db.from("leads").select(r.channel === "Email" ? "id,email" : "id,phone").eq("organization_id", org).eq("id", r.lead_id).single(),
        membershipQuery(),
      ]);
      if (sequence !== reviewSequence.current || lock.current || document.hidden) return;
      if (membership.error || !membership.data || membership.data.role !== space.role) {
        clearUnverifiedWorkspace();
        return setMessage("Workspace access changed. Reload this page or sign in again.");
      }
      if (destination.error || destination.data?.id !== r.lead_id)
        return setMessage("Customer unavailable. Refresh first.");
      const exact = destination.data as {id:string;email?:string|null;phone?:string|null};
      const value = r.channel === "Email" ? exact.email : exact.phone;
      if (!value) return setMessage("Customer unavailable. Refresh first.");
      const { data, error } = await db
        .from("pilot_queue")
        .select("channel,lead_id,price")
        .eq("organization_id", org)
        .eq("id", r.id)
        .eq("readiness", "Ready")
        .single();
      if (sequence !== reviewSequence.current || lock.current || document.hidden) return;
      if (error || !data || data.price !== r.price ||
          data.channel !== r.channel || data.lead_id !== r.lead_id)
        return setMessage("Request or price changed. Refresh before contact.");
      setReviewedDestination(value);
      H(r.id);
    } catch {
      if (sequence === reviewSequence.current)
        setMessage("Could not verify permission. Refresh before contact.");
    }
  }
  const chooseProduct = (
    <label>
      Exact product
      <select required value={product} onChange={(e) => B(e.target.value)}>
        <option value="">Choose an item</option>
        {products.map((p) => (
          <option key={p.id} value={p.id}>
            {productName(p)} · {rand(offer(p) ? p.promo_price : p.unit_price)}
          </option>
        ))}
      </select>
    </label>
  );
  const date = (
    <label>
      {form === "Retry later" ? "Retry on" : "Review by"}
      <input
        name="date"
        type="date"
        min={day(form === "Retry later" ? 1 : 0)}
        max={
          form === "Retry later"
            ? queue.find((r) => r.id === selected)?.review_by
            : day(365)
        }
        defaultValue={day(form === "Retry later" ? 1 : 30)}
        required
      />
    </label>
  );
  function row(r: RequestRow) {
    const p = r.state === "Open" ? peopleById.get(r.lead_id) : (historyNamesById.get(r.lead_id) || peopleById.get(r.lead_id));
    const actions = requestActions(r);
    return (
      <article key={r.id}>
        <div className="spLine">
          <strong>{p?.business_name || "Customer"}</strong>
          <b>{r.state === "Open" ? r.readiness : r.state}</b>
        </div>
        <p>
          {productName(productsById.get(r.product_id))}
          {r.state === "Open" ? ` · ${rand(r.price)}` : ""}
        </p>
        <small>
          {r.channel} once · {r.reason} {r.budget ? rand(r.budget) : ""} ·
          Review by {r.review_by}
          {r.closed_at ? ` · Closed ${new Date(r.closed_at).toLocaleDateString("en-ZA", {timeZone:"Africa/Johannesburg"})}` : ""}
        </small>
        {actions.review && contact === r.id && reviewedDestination !== null ? (
          <>
            <p>
              {r.channel} · {reviewedDestination}
            </p>
            <small>
              Contact manually only about this item. No automatic messages.
            </small>
            <div className="spLine">
              <button
                onClick={() => run(() => change(r.id, { state: "Reached" }))}
              >
                Mark reached
              </button>
              <button
                onClick={() => {
                  J(r.id);
                  open("Retry later");
                }}
              >
                Retry later
              </button>
            </div>
          </>
        ) : null}
        <div className="spLine">
          {actions.review && contact !== r.id && (
            <button onClick={() => reveal(r)}>
              Review {r.channel.toLowerCase()}
            </button>
          )}
          {actions.withdraw && <button
            className="spSoft"
            onClick={() => {
              J(r.id);
              open("Withdraw request", r.lead_id, r.product_id);
            }}
          >
            Withdraw
          </button>}
          {actions.renew && p && productsById.has(r.product_id) && <button className="spSoft" onClick={()=>{open("One-time request",r.lead_id,r.product_id); R(r.reason); C(r.channel); setMessage("Previous permission closed. Confirm a new request with the customer before saving.");}}>Review new permission</button>}
        </div>
      </article>
    );
  }
  const workspaceActions = <div className="spLine">
    <span>{space.name} · {space.role}</span>
    {spaces.length > 1 && (
      <select aria-label="Workspace" value={org} onChange={e=>{
        location.assign("/dashboard/pilot?org=" + encodeURIComponent(e.target.value) + (approvedLayout ? "&layout=original" : ""));
      }}>{spaces.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select>
    )}
    <a href={"/dashboard?org=" + org}>Full CRM <ArrowUpRight size={15}/></a>
    <SignOut />
  </div>;
  const originalHome=approvedLayout && loaded && !form && tab===0;
  const title=form || (approvedLayout && tab===0 ? "Home" : tab===5 ? "Performance" : tab===6 ? "Profile" : tabs[tab]);
  const Container=approvedLayout?"div":"main";
  const body=(
    <Container className="spLive">
      {!approvedLayout && <><header>
        <div><strong>SalesPilot <small>by Narwhal</small></strong><div>{space.name} · {space.role}</div></div>
        <button aria-label="Refresh" onClick={()=>run()} disabled={busy}><RefreshCw size={18}/></button>
      </header>{workspaceActions}</>}
      {!originalHome && <h1 id="salespilot-pilot-title" tabIndex={-1}>{title}</h1>}
      <InstallEntry inDashboard visible={loaded && !form && tab===0} />
      <DailyQuote key={user} user={user} show={loaded && !busy && !form && tab===0} />
      <div role="status">{busy ? "Updating…" : message}</div>
      <fieldset disabled={busy}>
        {loaded && ((form ? needsDirectory(form) : tab === 1) && !directoryFull) && <p role="status">Loading customer details…</p>}
        {loaded && !((form ? needsDirectory(form) : tab === 1) && !directoryFull) &&
          (form ? (
            <form key={form} onSubmit={submit}>
              {["One-time request", "Task", "Log activity"].includes(form) && (
                <label>
                  Customer
                  <select
                    required
                    value={lead}
                    onChange={(e) => A(e.target.value)}
                  >
                    <option value="">Choose a customer</option>
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.business_name} ·{" "}
                        {p.phone?.slice(-4) || p.email?.split("@")[1]}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {form === "Global leaderboard" && (
                <>
                  <p>
                    This week in South Africa. Each self-reported sale
                    earns 10 XP. Every 100 XP raises your level.
                  </p>
                  {rankingDetails === null && <p role="status">Loading full rankings…</p>}
                  {rankingDetails?.map((r, i) => (
                    <div className="spLine" key={r.handle}>
                      <strong>
                        {i + 1}. {r.handle}
                      </strong>
                      <small>
                        {r.weekly} sales · {r.xp} XP · Level{" "}
                        {1 + Math.floor(r.xp / 100)}
                      </small>
                    </div>
                  ))}
                  {rankingDetails?.length === 0 && <p>No sellers have joined yet.</p>}
                  <label>
                    Username
                    <input
                      name="alias"
                      required
                      pattern="[A-Za-z][A-Za-z0-9_]{2,23}"
                      minLength={3}
                      maxLength={24}
                      defaultValue={alias}
                      placeholder="RetailStar"
                    />
                  </label>
                  <small>
                    Use a nickname starting with a letter. Avoid real names and
                    phone numbers.
                  </small>
                  <label>
                    <input
                      name="listed"
                      type="checkbox"
                      defaultChecked={listed}
                    />{" "}
                    Show my username, weekly sales count and lifetime XP across
                    workspaces to all signed-in sellers. Clear and save to
                    leave.
                  </label>
                </>
              )}
              {form === "Daily goal" && (
                <label>
                  Visits per day
                  <input
                    type="number"
                    name="target"
                    min="1"
                    max="999"
                    defaultValue={target}
                    required
                  />
                </label>
              )}
              {form === "New customer" && (
                <>
                  <label>
                    Customer name
                    <input required name="name" maxLength={100} />
                  </label>
                  <label>
                    Phone
                    <input name="phone" type="tel" />
                  </label>
                  <label>
                    Email
                    <input name="email" type="email" />
                  </label>
                  <small>
                    Use only the details needed for this visit. Workspace
                    members can see these details. Saving a contact gives no
                    marketing permission.
                  </small>
                  <label>
                    <input type="checkbox" required /> I explained the purpose
                    and workspace access.
                  </label>
                </>
              )}
              {form === "Task" && (
                <>
                  <label>
                    Internal reminder
                    <input name="title" required maxLength={120} />
                  </label>
                  <label>
                    Due in South Africa
                    <input name="time" type="datetime-local" required />
                  </label>
                  <small>
                    This task does not authorise promotional contact.
                  </small>
                </>
              )}
              {form === "Log activity" && (
                <>
                  <label>
                    Activity
                    <select value={kind} onChange={(e) => K(e.target.value)}>
                      {[...kinds, ...(manager ? ["Resolved"] : [])].map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                  </label>
                  {kind === "Sale" && (
                    <>
                      {chooseProduct}
                      <label>
                        Sale amount (R)
                        <input
                          type="number"
                          name="amount"
                          required
                          step=".01"
                          min="0"
                        />
                      </label>
                    </>
                  )}
                  {["Deletion review", "Stop contact"].includes(kind) && (
                    <label>
                      <input type="checkbox" required /> {kind === "Stop contact"
                        ? "Close this customer’s open requests and block matching phone or email in this workspace."
                        : "Block future requests and close open ones. Deletions need separate review."}
                    </label>
                  )}
                  {kind === "Resolved" && (
                    <label>
                      <input type="checkbox" required /> All open complaints and
                      privacy concerns for this customer have been addressed.
                    </label>
                  )}
                  <label>
                    Team note
                    <textarea
                      name="note"
                      maxLength={500}
                      placeholder="Keep it brief. Leave out sensitive details."
                    />
                  </label>
                </>
              )}
              {form === "One-time request" && (
                <>
                  {chooseProduct}
                  <label>
                    When
                    <select value={reason} onChange={(e) => R(e.target.value)}>
                      {reasons.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  {reason === "Budget" && (
                    <label>
                      Maximum price (R)
                      <input
                        required
                        name="budget"
                        type="number"
                        min=".01"
                        step=".01"
                      />
                    </label>
                  )}
                  <label>
                    Contact by
                    <select value={channel} onChange={(e) => C(e.target.value)}>
                      {channels.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Requested via
                    <select name="source">
                      {["In store", "Phone", "Customer message"].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  {date}
                  <p>
                    {person?.business_name} · {channel} ·{" "}
                    {channel === "Email" ? person?.email : person?.phone}
                  </p>
                  <label>
                    <input type="checkbox" name="ok" required /> The customer
                    asked for one contact about this exact item under the
                    conditions above and knows they can withdraw.
                  </label>
                </>
              )}
              {form === "Withdraw request" && (
                <p>
                  Stop this request for {person?.business_name} ·{" "}
                  {productName(item)}?
                </p>
              )}
              {form === "Retry later" && date}
              {["New product", "Edit offer"].includes(form) && (
                <>
                  {item ? (
                    <strong>{productName(item)}</strong>
                  ) : (
                    <>
                      <label>
                        Product and variant
                        <input name="name" required />
                      </label>
                      <label>
                        SKU
                        <input name="sku" required />
                      </label>
                    </>
                  )}
                  <label>
                    Regular price (R)
                    <input
                      name="price"
                      min="0"
                      type="number"
                      step=".01"
                      defaultValue={item?.unit_price}
                      required
                    />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      name="stock"
                      defaultChecked={item?.in_stock ?? true}
                    />{" "}
                    In stock
                  </label>
                  {item && (
                    <>
                      <label>
                        Offer price (R) · clear to end
                        <input
                          type="number"
                          step=".01"
                          min="0"
                          defaultValue={item.promo_price ?? ""}
                          name="promo"
                        />
                      </label>
                      <label>
                        Starts
                        <input
                          type="date"
                          name="start"
                          defaultValue={item.promo_start || day()}
                        />
                      </label>
                      <label>
                        Ends
                        <input
                          type="date"
                          name="end"
                          defaultValue={item.promo_end || day(7)}
                        />
                      </label>
                    </>
                  )}
                </>
              )}
              <button type="submit" disabled={form === "Global leaderboard" && rankingDetails === null}>
                {form === "Withdraw request" ? "Confirm withdrawal" : "Save"}
              </button>
              <button
                type="button"
                className="spSoft"
                onClick={() => {setForm(""); setRankingDetails(null);}}
              >
                Cancel
              </button>
            </form>
          ) : (
            <>
              {tab === 0 && (approvedLayout ? <ApprovedHome
                alias={alias} visits={visits} goal={target} customers={customerCount} tasks={tasks}
                personName={name} logs={logs} queueReady={ready.length} queueOpen={queue.length} navigate={go}
                newCustomer={()=>open("New customer")} record={()=>open("Log activity")} newRequest={()=>open("One-time request")}
                editGoal={()=>open("Daily goal")} board={board} /> :
                <>
                  <article className="spGoal">
                    <div className="spLine">
                      My visits today
                      <button onClick={() => open("Daily goal")}>
                        Edit goal
                      </button>
                    </div>
                    <strong>
                      {visits} / {target}
                    </strong>
                    <progress value={visits} max={target} />
                    <small>
                      {Math.max(0, target - visits)} left · South African time
                    </small>
                  </article>
                  <div className="spGrid">
                    <button onClick={() => open("New customer")}>
                      ＋ Customer
                    </button>
                    <button onClick={() => open("Log activity")}>
                      Log activity
                    </button>
                    <button
                      className="spSoft"
                      onClick={() => open("One-time request")}
                    >
                      New request
                    </button>
                    <button className="spSoft" onClick={() => go(4)}>
                      Tasks · {tasks.length}
                    </button>
                  </div>
                  <h2>Ready for follow-up · {ready.length}</h2>
                   <small>Refresh for colleagues’ changes. Always review permission and current offer before contacting.</small>
                  {ready.slice(0, 3).map(row)}
                  {!ready.length && (
                    <p>
                      No matching offers yet. Add a customer and a product to
                      start a request.
                    </p>
                  )}
                  <button className="spSoft" onClick={() => go(2)}>
                    View wishlist
                  </button>
                  <h2>Performance</h2>
                  <button
                    className="spSoft"
                    onClick={() => open("Global leaderboard")}
                  >
                    Global leaderboard · {listed ? alias : "Private"}
                  </button>
                  <h2>Recent team activity</h2>
                  {logs.slice(0, 10).map((l) => (
                    <article key={l.id}>
                      <strong>
                        {l.kind} · {name(l.lead_id)}
                      </strong>
                      <p>
                        {l.amount != null ? rand(l.amount) : ""} {l.note}
                      </p>
                      <small>
                        {new Date(l.created_at).toLocaleString("en-ZA")}
                      </small>
                    </article>
                  ))}
                </>
              )}
              {approvedLayout && (tab===5 || tab===6) && <ApprovedSecondary
                profile={tab===6} alias={alias} listed={listed} visits={visits} board={board}
                settings={()=>open("Global leaderboard")} actions={workspaceActions} />}
              {tab === 1 && (
                <>
                  {newCustomerId && people.some(p=>p.id===newCustomerId) && <article className="spSoft">
                    <strong>{name(newCustomerId)} saved</strong>
                    <div className="spLine"><button onClick={()=>{open("Log activity",newCustomerId);setNewCustomerId("")}}>Log visit</button>
                      <button onClick={()=>{open("Task",newCustomerId);setNewCustomerId("")}}>Set follow-up</button>
                      <button className="spSoft" onClick={()=>setNewCustomerId("")}>Dismiss</button></div>
                  </article>}
                  <button onClick={() => open("New customer")}>
                    ＋ New customer
                  </button>
                  <input
                    type="search"
                    placeholder="Find a name or phone"
                    aria-label="Find customer"
                    value={search}
                    onChange={(e) => {S(e.target.value); setCustomerCardLimit(CUSTOMER_CARD_BATCH);}}
                  />
                  {filteredCustomers
                    .slice(0,customerCardLimit)
                    .map((p) => (
                      <article key={p.id}>
                        <strong>{p.business_name}</strong>
                        <small>
                          {" "}
                          · {p.phone ? "•••• " + p.phone.slice(-4) : "Email"}
                        </small>
                        <div className="spLine">
                          <button
                            onClick={() => open("One-time request", p.id)}
                          >
                            Request
                          </button>
                          <button
                            className="spSoft"
                            onClick={() => open("Log activity", p.id)}
                          >
                            Activity
                          </button>
                          <button
                            className="spSoft"
                            onClick={() => open("Task", p.id)}
                          >
                            Task
                          </button>
                        </div>
                      </article>
                    ))}
                  {filteredCustomers.length > customerCardLimit && <>
                    <p role="status">Showing {customerCardLimit} of {filteredCustomers.length} loaded matches.</p>
                    <button type="button" className="spSoft" onClick={()=>setCustomerCardLimit(n=>n+CUSTOMER_CARD_BATCH)}>Show more customers</button>
                  </>}
                  {customerCount > people.length && <small>Search covers {people.length} of {customerCount} customers loaded in this pilot.</small>}
                </>
              )}
              {tab === 2 && (
                <>
                  <button onClick={() => open("One-time request")}>
                    ＋ One-time request
                  </button>
                  <select
                    aria-label="Filter wishlist"
                    value={filter}
                    onChange={(e) => {F(e.target.value); invalidateReview(); if(e.target.value === "History") void loadHistory();}}
                  >
                    {[
                      "Open",
                      "Ready",
                      "Paused",
                      "Waiting",
                      "Scheduled",
                      "Expired",
                      "Unavailable",
                      "Blocked",
                      "History",
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  {filter === "History" ? <>
                    <p>Recent closed permissions (up to 100). History does not authorize contact.</p>
                    {historyLoading && <p role="status">Loading permission history…</p>}
                    {historyError && <p role="alert">{historyError}</p>}
                    {!historyLoading && historyLoaded && history.map(row)}
                    {!historyLoading && historyLoaded && !history.length && <p>No closed permissions.</p>}
                  </> : <>
                    {wishlistRows(queue,filter).map(row)}
                    {!wishlistRows(queue,filter).length && <p>No matching requests.</p>}
                  </>}
                </>
              )}
              {tab === 3 && (
                <>
                  {manager ? (
                    <button onClick={() => open("New product")}>
                      ＋ New product
                    </button>
                  ) : (
                    <p>Managers maintain prices and stock.</p>
                  )}
                  {manager && catalogueEnabled && <PackageImportPanel
                    org={org}
                    skus={products.map(p => p.sku)}
                    insert={rows => check(db.from("products").insert(rows))}
                    refresh={refresh}
                  />}
                  {products.map((p) => (
                    <article key={p.id}>
                      <strong>{productName(p)}</strong>
                      <p>
                        {offer(p) ? (
                          <>
                            <s>{rand(p.unit_price)}</s> {rand(p.promo_price)}{" "}
                            until {p.promo_end}
                          </>
                        ) : (
                          rand(p.unit_price)
                        )}{" "}
                        · {p.in_stock ? "In stock" : "Out of stock"}
                      </p>
                      <div className="spLine">
                        {manager && (
                          <button onClick={() => open("Edit offer", "", p.id)}>
                            Edit offer
                          </button>
                        )}
                        <button
                          className="spSoft"
                          onClick={() => open("One-time request", "", p.id)}
                        >
                          Request
                        </button>
                      </div>
                    </article>
                  ))}
                  {!products.length && <p>No active products yet.</p>}
                </>
              )}
              {tab === 4 && (
                <>
                  <button onClick={() => open("Task")}>＋ New task</button>
                  {!tasks.length && <p>All caught up.</p>}
                  {tasks.map((t) => (
                    <article key={t.id}>
                      <strong>{t.title}</strong>
                      <p>
                        {name(t.lead_id)} ·{" "}
                        {new Date(t.due_at).toLocaleString("en-ZA", {
                          timeZone: "Africa/Johannesburg",
                        })}{" "}
                        SAST
                      </p>
                      <button
                        onClick={() =>
                          run(() =>
                            check(
                              db
                                .from("follow_ups")
                                .update({
                                  completed_at: new Date().toISOString(),
                                })
                                .eq("organization_id", org)
                                .eq("id", t.id)
                                .is("completed_at", null)
                                .select("id")
                                .single(),
                            ),
                          )
                        }
                      >
                        Complete
                      </button>
                    </article>
                  ))}
                </>
              )}
            </>
          ))}
      </fieldset>
      {!approvedLayout && <nav>
        {tabs.map((t, i) => {
          const Icon = icons[i];
          return (
            <button
              key={t}
              disabled={busy}
              aria-current={!form && i === tab ? "page" : undefined}
              onClick={() => go(i)}
            >
              <Icon size={20} />
              {t}
            </button>
          );
        })}
      </nav>}
    </Container>
  );
  if (!approvedLayout) return body;
  return <ApprovedFrame busy={busy} refresh={()=>run()} active={form?null:tab} title={title} go={go} actions={workspaceActions}
    quick={[
      {label:"Add Customer", onClick:()=>open("New customer")},
      {label:"Record Interaction", onClick:()=>open("Log activity")},
      {label:"Create a follow-up", onClick:()=>open("Task")},
      {label:"Add promotion request", onClick:()=>open("One-time request")},
    ]}>
    <div className="approved-body">{body}</div>
  </ApprovedFrame>;
}
