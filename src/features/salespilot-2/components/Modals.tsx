import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { motion } from "motion/react";
import { BACKDROP_TRANSITION, MODAL_TRANSITION } from "../utils/motion";
import type {
  Lead,
  LeadTemperature,
  LostReason,
  Product,
  Quote,
  QuoteLineItem,
  StageKey,
} from "../types/crm";
import {
  PIPELINE_STAGES,
  calculateQuoteTotal,
  formatShortDate,
  formatZar,
  parseLeadsCsv,
} from "../utils/crm";
import {
  computeDateOffsetString,
  deriveProfileFromEmail,
  findDuplicateLead,
  formatEmailInput,
  formatZaPhone,
  getNextMondayString,
  getNextQuoteNumber,
  getTaskTitleSuggestions,
  inferBusinessType,
  suggestProductSku,
  toSmartTitleCase,
} from "../utils/smartInput";
import { AppIcon } from "./AppIcon";
import { SmartCombobox, type SmartOption } from "./SmartCombobox";

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={BACKDROP_TRANSITION}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4 sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 6 }}
        transition={MODAL_TRANSITION}
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 pb-5 mb-5 border-b border-slate-100">
          <h2 className="font-display text-lg font-bold text-slate-900">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="h-9 w-9 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 flex items-center justify-center cursor-pointer"
          >
            <AppIcon name="close" size={18} />
          </button>
        </div>
        {children}
      </motion.section>
    </motion.div>
  );
}

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none";
const labelCls = "block text-xs font-semibold text-slate-700 mb-1.5";

export function LeadModal({
  editing,
  defaultOwner,
  existingLeads = [],
  products = [],
  onOpenExisting,
  onClose,
  onSave,
}: {
  editing: Lead | null;
  defaultOwner: string;
  existingLeads?: Lead[];
  products?: Product[];
  onOpenExisting?: (leadId: string) => void;
  onClose: () => void;
  onSave: (payload: Omit<Lead, "id" | "created_at">) => void;
}) {
  const [error, setError] = useState("");
  const [businessName, setBusinessName] = useState(editing?.business_name || "");
  const [contactPerson, setContactPerson] = useState(
    editing?.contact_person || ""
  );
  const [phone, setPhone] = useState(editing?.phone || "");
  const [email, setEmail] = useState(editing?.email || "");
  const [businessType, setBusinessType] = useState(editing?.business_type || "");
  const [productsNeeded, setProductsNeeded] = useState(
    editing?.products_needed || ""
  );
  const [temperature, setTemperature] = useState<LeadTemperature>(
    editing?.temperature || "warm"
  );
  const [status, setStatus] = useState<StageKey>(editing?.status || "new");
  const [estimatedValue, setEstimatedValue] = useState(
    String(editing?.estimated_value ?? 0)
  );
  const [source, setSource] = useState(editing?.source || "Manual entry");
  const [owner, setOwner] = useState(editing?.owner || defaultOwner);
  const [notes, setNotes] = useState(editing?.notes || "");

  const [bizTouched, setBizTouched] = useState(Boolean(editing?.business_name));
  const [contactTouched, setContactTouched] = useState(
    Boolean(editing?.contact_person)
  );
  const [typeTouched, setTypeTouched] = useState(Boolean(editing?.business_type));

  const duplicateLead = useMemo(
    () => findDuplicateLead(existingLeads, businessName, email, editing?.id),
    [existingLeads, businessName, email, editing?.id]
  );

  const productOptions = useMemo<SmartOption<Product>[]>(() => {
    const map = new Map<string, SmartOption<Product>>();
    for (const p of products) {
      map.set(p.name.toLowerCase(), {
        id: p.id,
        label: p.name,
        meta: p.category || p.sku || undefined,
        rightText: formatZar(p.unit_price),
        payload: p,
      });
    }
    for (const l of existingLeads) {
      if (l.products_needed && !map.has(l.products_needed.toLowerCase())) {
        map.set(l.products_needed.toLowerCase(), {
          id: `prev-${l.id}`,
          label: l.products_needed,
          meta: "Previously ordered",
        });
      }
    }
    return Array.from(map.values());
  }, [products, existingLeads]);

  const ownerOptions = useMemo<SmartOption[]>(() => {
    const names = new Set<string>([
      defaultOwner,
      "Thabo Mokoena",
      "Amina Patel",
    ]);
    for (const l of existingLeads) {
      if (l.owner) names.add(l.owner);
    }
    return Array.from(names)
      .filter(Boolean)
      .map((n) => ({ id: `owner-${n}`, label: n }));
  }, [existingLeads, defaultOwner]);

  function handleBusinessChange(next: string) {
    setBizTouched(true);
    setBusinessName(next);
    if (!typeTouched) {
      const inferred = inferBusinessType(next);
      if (inferred) setBusinessType(inferred);
    }
  }

  function handleEmailChange(next: string) {
    setEmail(next);
    if (!editing) {
      const { contactSuggestion, businessSuggestion } =
        deriveProfileFromEmail(next);
      if (!contactTouched && contactSuggestion) {
        setContactPerson(contactSuggestion);
      }
      if (!bizTouched && businessSuggestion) {
        setBusinessName(businessSuggestion);
        if (!typeTouched) {
          const inferred = inferBusinessType(businessSuggestion);
          if (inferred) setBusinessType(inferred);
        }
      }
    }
  }

  function handlePhoneChange(next: string) {
    const digits = next.replace(/\D/g, "");
    if (!next.startsWith("+") && digits.length === 10 && digits.startsWith("0")) {
      setPhone(formatZaPhone(next));
      return;
    }
    setPhone(next);
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanBiz = toSmartTitleCase(businessName);
    if (!cleanBiz) {
      setError("Business name is required.");
      return;
    }

    onSave({
      business_name: cleanBiz,
      contact_person: toSmartTitleCase(contactPerson) || null,
      phone: formatZaPhone(phone) || null,
      email: formatEmailInput(email) || null,
      business_type: businessType.trim() || inferBusinessType(cleanBiz) || null,
      products_needed: productsNeeded.trim() || null,
      temperature,
      status,
      estimated_value: Math.max(0, Number(estimatedValue || 0)),
      source: source.trim() || "Manual entry",
      owner: toSmartTitleCase(owner) || defaultOwner,
      notes: notes.trim() || null,
    });
  }

  return (
    <Modal
      title={editing ? "Edit contact & opportunity" : "Add new contact"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {!editing && (
          <div className="flex items-center justify-between rounded-xl bg-blue-50 border border-blue-100 px-4 py-2.5 text-xs text-blue-900">
            <span className="font-medium">Need sample data? Auto-populate a test lead in 1 click.</span>
            <button
              type="button"
              onClick={() => {
                setBusinessName("Table Mountain Café & Deli");
                setContactPerson("Lerato Khumalo");
                setEmail("lerato@tablemountaincafe.co.za");
                setPhone("021 555 3821");
                setBusinessType("Hospitality & Catering");
                setProductsNeeded("Commercial Espresso Bar & Grinder");
                setEstimatedValue("48500");
                setTemperature("hot");
              }}
              className="rounded-lg bg-blue-600 px-2.5 py-1 font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              ⚡ Fill Demo Lead
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {duplicateLead && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900 flex items-center justify-between gap-3">
            <span>
              Matching record found: <strong>{duplicateLead.business_name}</strong>
              {duplicateLead.contact_person
                ? ` (${duplicateLead.contact_person})`
                : ""}
            </span>
            {onOpenExisting && (
              <button
                type="button"
                onClick={() => onOpenExisting(duplicateLead.id)}
                className="font-semibold text-amber-950 underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open existing
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="lead-business" className={labelCls}>
              Business name
            </label>
            <input
              id="lead-business"
              name="business_name"
              autoComplete="organization"
              required
              value={businessName}
              onChange={(e) => handleBusinessChange(e.target.value)}
              onBlur={() => setBusinessName((v) => toSmartTitleCase(v))}
              placeholder="e.g. Kalahari Boutique Lodge"
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="lead-contact" className={labelCls}>
              Contact person
            </label>
            <input
              id="lead-contact"
              name="contact_person"
              autoComplete="name"
              value={contactPerson}
              onChange={(e) => {
                setContactTouched(true);
                setContactPerson(e.target.value);
              }}
              onBlur={() => setContactPerson((v) => toSmartTitleCase(v))}
              placeholder="e.g. Sipho Mthembu"
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="lead-phone" className={labelCls}>
              Phone
            </label>
            <input
              id="lead-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => handlePhoneChange(e.target.value)}
              onBlur={() => setPhone((v) => formatZaPhone(v))}
              placeholder="082 000 0000 or +27..."
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="lead-email" className={labelCls}>
              Email
            </label>
            <input
              id="lead-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => handleEmailChange(e.target.value)}
              onBlur={() => setEmail((v) => formatEmailInput(v))}
              placeholder="contact@business.co.za"
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="lead-type" className={labelCls}>
              Business type
            </label>
            <select
              id="lead-type"
              name="business_type"
              value={businessType}
              onChange={(e) => {
                setTypeTouched(true);
                setBusinessType(e.target.value);
              }}
              className={inputCls}
            >
              <option value="">Select type</option>
              {[
                "Guesthouse",
                "Hotel",
                "Lodge",
                "Airbnb",
                "Retail",
                "Property group",
                "Professional services",
                "Other",
              ].map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="lead-temp" className={labelCls}>
              Temperature
            </label>
            <select
              id="lead-temp"
              name="temperature"
              value={temperature}
              onChange={(e) =>
                setTemperature(e.target.value as LeadTemperature)
              }
              className={inputCls}
            >
              <option value="hot">Hot</option>
              <option value="warm">Warm</option>
              <option value="cold">Cold</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="lead-products" className={labelCls}>
              Products / services
            </label>
            <SmartCombobox<Product>
              id="lead-products"
              name="products_needed"
              value={productsNeeded}
              onChangeValue={setProductsNeeded}
              options={productOptions}
              onSelectOption={(opt) => {
                if (
                  opt.payload &&
                  (!estimatedValue || Number(estimatedValue) === 0)
                ) {
                  setEstimatedValue(String(opt.payload.unit_price * 10));
                }
              }}
              placeholder="Type to search catalogue..."
              className={inputCls}
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="lead-value" className="text-xs font-semibold text-slate-700">
                Estimated value (ZAR)
              </label>
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                {formatZar(Number(estimatedValue || 0))}
              </span>
            </div>
            <input
              id="lead-value"
              name="estimated_value"
              type="number"
              inputMode="numeric"
              min="0"
              step="100"
              value={estimatedValue}
              onChange={(e) => setEstimatedValue(e.target.value)}
              className={`${inputCls} tabular-nums`}
            />
            <div className="flex items-center gap-1.5 mt-1.5">
              {[10000, 25000, 50000, 100000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setEstimatedValue(String(preset))}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-blue-50 hover:text-blue-700 cursor-pointer tabular-nums"
                >
                  R {preset / 1000}k
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="lead-stage" className={labelCls}>
              Deal stage
            </label>
            <select
              id="lead-stage"
              name="status"
              value={status}
              onChange={(e) => setStatus(e.target.value as StageKey)}
              className={inputCls}
            >
              {PIPELINE_STAGES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
              <option value="lost">Lost</option>
            </select>
          </div>
          <div>
            <label htmlFor="lead-source" className={labelCls}>
              Lead source
            </label>
            <select
              id="lead-source"
              name="source"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className={inputCls}
            >
              {[
                "Manual entry",
                "Website",
                "Referral",
                "Social media",
                "Prospecting",
                "Walk-in",
                "CSV import",
                "Other",
              ].map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="lead-owner" className={labelCls}>
              Owner
            </label>
            <SmartCombobox
              id="lead-owner"
              name="owner"
              value={owner}
              onChangeValue={setOwner}
              options={ownerOptions}
              onBlurFormat={() => setOwner((v) => toSmartTitleCase(v) || defaultOwner)}
              placeholder="Assign owner..."
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label htmlFor="lead-notes" className={labelCls}>
            Notes
          </label>
          <textarea
            id="lead-notes"
            name="notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional context from initial call or inquiry..."
            className={inputCls}
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            {editing ? "Save changes" : "Add contact"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function ShortcutsModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Keyboard shortcuts & speed tips" onClose={onClose}>
      <div className="space-y-4 text-sm text-slate-700">
        <p className="text-xs text-slate-500">
          SalesPilot is designed for lightning-fast keyboard navigation. Use these shortcuts to speed up your sales workflow:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <span className="font-medium text-slate-800">Command Palette</span>
            <kbd className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-xs">
              ⌘K / Ctrl+K
            </kbd>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <span className="font-medium text-slate-800">New Contact / Lead</span>
            <kbd className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-xs">
              C
            </kbd>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <span className="font-medium text-slate-800">New Follow-up Task</span>
            <kbd className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-xs">
              T
            </kbd>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <span className="font-medium text-slate-800">New Quotation</span>
            <kbd className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-xs">
              Q
            </kbd>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <span className="font-medium text-slate-800">Navigate Lists</span>
            <kbd className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-xs">
              J / K
            </kbd>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <span className="font-medium text-slate-800">Close / Dismiss</span>
            <kbd className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-xs">
              Esc
            </kbd>
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function FollowUpModal({
  activeLeads,
  defaultLeadId,
  onClose,
  onSave,
}: {
  activeLeads: Lead[];
  defaultLeadId?: string;
  onClose: () => void;
  onSave: (payload: {
    lead_id: string;
    business_name: string;
    title: string;
    due_at: string;
    notes: string | null;
  }) => void;
}) {
  const initialLead =
    activeLeads.find((l) => l.id === defaultLeadId) || activeLeads[0];

  const [error, setError] = useState("");
  const [selectedLeadId, setSelectedLeadId] = useState(initialLead?.id || "");
  const [leadQuery, setLeadQuery] = useState(initialLead?.business_name || "");
  const [title, setTitle] = useState(() =>
    defaultLeadId && initialLead ? getTaskTitleSuggestions(initialLead)[0] || "" : ""
  );
  const [dueDate, setDueDate] = useState(() => computeDateOffsetString(1));
  const [dueTime, setDueTime] = useState("09:00");
  const [notes, setNotes] = useState("");

  const selectedLead = useMemo(
    () => activeLeads.find((l) => l.id === selectedLeadId),
    [activeLeads, selectedLeadId]
  );

  const leadOptions = useMemo<SmartOption<Lead>[]>(
    () =>
      activeLeads.map((l) => ({
        id: l.id,
        label: l.business_name,
        meta: `${l.contact_person || "No contact"} · ${
          PIPELINE_STAGES.find((s) => s.key === l.status)?.label || l.status
        }`,
        rightText: formatZar(l.estimated_value),
        payload: l,
      })),
    [activeLeads]
  );

  const titleSuggestions = useMemo(
    () => getTaskTitleSuggestions(selectedLead),
    [selectedLead]
  );

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const resolvedLead =
      selectedLead ||
      activeLeads.find(
        (l) => l.business_name.toLowerCase() === leadQuery.trim().toLowerCase()
      );
    const cleanTitle = title.trim();

    if (!resolvedLead || !cleanTitle || !dueDate) {
      setError(
        "Please pick a business, enter a task title, and choose a due date."
      );
      return;
    }

    onSave({
      lead_id: resolvedLead.id,
      business_name: resolvedLead.business_name,
      title: cleanTitle,
      due_at: new Date(`${dueDate}T${dueTime || "09:00"}:00`).toISOString(),
      notes: notes.trim() || null,
    });
  }

  return (
    <Modal title="Create follow-up task" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        <div>
          <label htmlFor="task-lead" className={labelCls}>
            Business / lead
          </label>
          <SmartCombobox<Lead>
            id="task-lead"
            value={leadQuery}
            onChangeValue={(val) => {
              setLeadQuery(val);
              const exact = activeLeads.find(
                (l) => l.business_name.toLowerCase() === val.trim().toLowerCase()
              );
              if (exact) setSelectedLeadId(exact.id);
            }}
            options={leadOptions}
            allowFreeText={false}
            onSelectOption={(opt) => {
              if (opt.payload) setSelectedLeadId(opt.payload.id);
            }}
            placeholder="Search business or contact..."
            className={inputCls}
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="task-title" className={labelCls}>
            Task title
          </label>
          <SmartCombobox
            id="task-title"
            name="title"
            required
            value={title}
            onChangeValue={setTitle}
            options={titleSuggestions.map((s, idx) => ({
              id: `tt-${idx}`,
              label: s,
            }))}
            placeholder="Type or choose a stage-matched suggestion..."
            className={inputCls}
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {titleSuggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setTitle(s)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">
              Schedule preset
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                {
                  label: "Today 14:00",
                  date: computeDateOffsetString(0),
                  time: "14:00",
                },
                {
                  label: "Tomorrow 09:00",
                  date: computeDateOffsetString(1),
                  time: "09:00",
                },
                {
                  label: "In 3 days",
                  date: computeDateOffsetString(3),
                  time: "09:00",
                },
                {
                  label: "Next Monday",
                  date: getNextMondayString(),
                  time: "09:00",
                },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setDueDate(p.date);
                    setDueTime(p.time);
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    dueDate === p.date && dueTime === p.time
                      ? "border-blue-300 bg-blue-50 text-blue-700"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="task-date" className={labelCls}>
                Due date
              </label>
              <input
                id="task-date"
                name="due_date"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="task-time" className={labelCls}>
                Due time
              </label>
              <input
                id="task-time"
                name="due_time"
                type="time"
                required
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="task-notes" className={labelCls}>
            Notes
          </label>
          <textarea
            id="task-notes"
            name="notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional details for the call or email..."
            className={inputCls}
          />
        </div>
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!activeLeads.length}
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            Create reminder
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function QuoteModal({
  leads,
  products,
  quotes = [],
  defaultLeadId,
  initialQuote,
  onClose,
  onSave,
}: {
  leads: Lead[];
  products: Product[];
  quotes?: Quote[];
  defaultLeadId?: string;
  initialQuote?: Quote | null;
  onClose: () => void;
  onSave: (payload: {
    quote_number: string;
    lead_id: string;
    business_name: string;
    total: number;
    line_items: QuoteLineItem[];
    valid_until: string | null;
    status: Quote["status"];
  }) => void;
}) {
  const initialLead =
    leads.find((l) => l.id === (initialQuote?.lead_id || defaultLeadId)) ||
    leads[0];

  const [error, setError] = useState("");
  const [quoteNumber, setQuoteNumber] = useState(() =>
    getNextQuoteNumber(quotes, initialQuote)
  );
  const [selectedLeadId, setSelectedLeadId] = useState(initialLead?.id || "");
  const [leadQuery, setLeadQuery] = useState(initialLead?.business_name || "");
  const [lineItems, setLineItems] = useState<QuoteLineItem[]>(
    () => initialQuote?.line_items || []
  );
  const [prodQuery, setProdQuery] = useState("");
  const [manualTotal, setManualTotal] = useState(
    String(initialQuote?.total ?? initialLead?.estimated_value ?? 15000)
  );
  const [validUntil, setValidUntil] = useState(
    initialQuote?.valid_until
      ? initialQuote.valid_until.slice(0, 10)
      : computeDateOffsetString(14)
  );
  const [status, setStatus] = useState<Quote["status"]>("draft");

  const catalogueTotal = useMemo(
    () => calculateQuoteTotal(lineItems),
    [lineItems]
  );

  const leadOptions = useMemo<SmartOption<Lead>[]>(
    () =>
      leads.map((l) => ({
        id: l.id,
        label: l.business_name,
        meta: l.contact_person || l.email || undefined,
        rightText: formatZar(l.estimated_value),
        payload: l,
      })),
    [leads]
  );

  const productOptions = useMemo<SmartOption<Product>[]>(
    () =>
      products.map((p) => ({
        id: p.id,
        label: p.name,
        meta: [p.sku, p.category].filter(Boolean).join(" · "),
        rightText: formatZar(p.unit_price),
        payload: p,
      })),
    [products]
  );

  function addProductItem(prod: Product) {
    setLineItems((prev) => {
      const existing = prev.find((item) => item.product_id === prod.id);
      if (existing) {
        return prev.map((item) =>
          item.product_id === prod.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [
        ...prev,
        {
          product_id: prod.id,
          name: prod.name,
          unit_price: prod.unit_price,
          quantity: 1,
        },
      ];
    });
    setProdQuery("");
  }

  function updateQty(prodId: string, qty: number) {
    if (qty <= 0) {
      setLineItems((prev) => prev.filter((i) => i.product_id !== prodId));
      return;
    }
    setLineItems((prev) =>
      prev.map((i) => (i.product_id === prodId ? { ...i, quantity: qty } : i))
    );
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanNum = quoteNumber.trim().toUpperCase();
    const match =
      leads.find((l) => l.id === selectedLeadId) ||
      leads.find(
        (l) => l.business_name.toLowerCase() === leadQuery.trim().toLowerCase()
      );
    if (!cleanNum || !match) {
      setError("Quote number and business are required.");
      return;
    }
    const finalTotal =
      lineItems.length > 0
        ? catalogueTotal
        : Math.max(0, Number(manualTotal || 0));

    onSave({
      quote_number: cleanNum,
      lead_id: match.id,
      business_name: match.business_name,
      total: finalTotal,
      line_items: lineItems,
      valid_until: validUntil || null,
      status,
    });
  }

  return (
    <Modal
      title={
        initialQuote
          ? `Revise quotation ${initialQuote.quote_number}`
          : "Create quotation"
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="quote-number" className={labelCls}>
              Quote number
            </label>
            <input
              id="quote-number"
              name="quote_number"
              required
              value={quoteNumber}
              onChange={(e) => setQuoteNumber(e.target.value)}
              onBlur={() => setQuoteNumber((v) => v.trim().toUpperCase())}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="quote-lead" className={labelCls}>
              Business
            </label>
            <SmartCombobox<Lead>
              id="quote-lead"
              value={leadQuery}
              onChangeValue={(val) => {
                setLeadQuery(val);
                const exact = leads.find(
                  (l) =>
                    l.business_name.toLowerCase() === val.trim().toLowerCase()
                );
                if (exact) {
                  setSelectedLeadId(exact.id);
                  if (!initialQuote && lineItems.length === 0) {
                    setManualTotal(String(exact.estimated_value || 15000));
                  }
                }
              }}
              options={leadOptions}
              allowFreeText={false}
              onSelectOption={(opt) => {
                if (opt.payload) {
                  setSelectedLeadId(opt.payload.id);
                  if (!initialQuote && lineItems.length === 0) {
                    setManualTotal(String(opt.payload.estimated_value || 15000));
                  }
                }
              }}
              placeholder="Search business..."
              className={inputCls}
            />
          </div>
        </div>

        {/* Searchable Catalogue Auto-fill */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800">
              Add items from product catalogue
            </span>
            <span className="text-xs font-semibold text-blue-700 tabular-nums">
              {lineItems.length > 0 ? formatZar(catalogueTotal) : "Optional"}
            </span>
          </div>

          <SmartCombobox<Product>
            ariaLabel="Search product catalogue to add"
            value={prodQuery}
            onChangeValue={setProdQuery}
            options={productOptions}
            allowFreeText={false}
            onSelectOption={(opt) => {
              if (opt.payload) addProductItem(opt.payload);
            }}
            placeholder="Type product name or SKU (e.g. towel, LIN-204)..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
          />

          {lineItems.length > 0 && (
            <div className="space-y-2 pt-1">
              {lineItems.map((item) => (
                <div
                  key={item.product_id}
                  className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-900 truncate">
                      {item.name}
                    </div>
                    <div className="text-slate-500 tabular-nums">
                      {formatZar(item.unit_price)} each
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="number"
                      min="1"
                      aria-label={`Quantity for ${item.name}`}
                      value={item.quantity}
                      onChange={(e) =>
                        updateQty(item.product_id, Number(e.target.value))
                      }
                      className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-center font-semibold tabular-nums"
                    />
                    <span className="font-bold text-slate-900 tabular-nums w-20 text-right">
                      {formatZar(item.unit_price * item.quantity)}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.product_id, 0)}
                      aria-label={`Remove ${item.name}`}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <AppIcon name="trash" size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="quote-total"
                className="text-xs font-semibold text-slate-700"
              >
                Total value (ZAR)
              </label>
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                {formatZar(
                  lineItems.length > 0
                    ? catalogueTotal
                    : Number(manualTotal || 0)
                )}
              </span>
            </div>
            <input
              id="quote-total"
              name="total"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              required
              readOnly={lineItems.length > 0}
              value={lineItems.length > 0 ? catalogueTotal : manualTotal}
              onChange={(e) => setManualTotal(e.target.value)}
              className={`${inputCls} tabular-nums ${
                lineItems.length > 0 ? "bg-slate-50 font-bold" : ""
              }`}
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="quote-valid"
                className="text-xs font-semibold text-slate-700"
              >
                Valid until
              </label>
              <div className="flex items-center gap-1">
                {[7, 14, 30].map((days) => {
                  const target = computeDateOffsetString(days);
                  return (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setValidUntil(target)}
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer ${
                        validUntil === target
                          ? "bg-blue-50 text-blue-700"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      +{days}d
                    </button>
                  );
                })}
              </div>
            </div>
            <input
              id="quote-valid"
              name="valid_until"
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>
        <div>
          <label htmlFor="quote-status" className={labelCls}>
            Status
          </label>
          <select
            id="quote-status"
            name="status"
            value={status}
            onChange={(e) => setStatus(e.target.value as Quote["status"])}
            className={inputCls}
          >
            <option value="draft">Draft</option>
            <option value="sent">Sent</option>
            <option value="accepted">Accepted</option>
            <option value="rejected">Rejected</option>
            <option value="expired">Expired</option>
          </select>
        </div>
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!leads.length}
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            Save quotation
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function PrintQuoteModal({
  quote,
  lead,
  workspaceName,
  onClose,
}: {
  quote: Quote;
  lead: Lead | undefined;
  workspaceName: string;
  onClose: () => void;
}) {
  return (
    <Modal title={`Quotation ${quote.quote_number}`} onClose={onClose}>
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-4">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <div className="font-display text-base font-bold text-slate-900">
                {workspaceName}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Prepared for {quote.business_name}
              </div>
              {lead?.contact_person && (
                <div className="text-xs text-slate-500">
                  Attn: {lead.contact_person}{" "}
                  {lead.email ? `· ${lead.email}` : ""}
                </div>
              )}
            </div>
            <div className="text-right">
              <div className="font-mono text-sm font-bold text-slate-900">
                {quote.quote_number}
              </div>
              <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                Issued {formatShortDate(quote.created_at)}
              </div>
              {quote.valid_until && (
                <div className="text-xs text-slate-500 tabular-nums">
                  Valid until {formatShortDate(quote.valid_until)}
                </div>
              )}
            </div>
          </div>

          {quote.line_items && quote.line_items.length > 0 ? (
            <div className="space-y-2">
              {quote.line_items.map((item) => (
                <div
                  key={item.product_id}
                  className="flex items-center justify-between text-sm py-1.5 border-b border-slate-200/70 last:border-b-0"
                >
                  <span className="text-slate-800">
                    {item.name} ×{" "}
                    <span className="tabular-nums">{item.quantity}</span>
                  </span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatZar(item.unit_price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center justify-between text-sm py-1">
              <span className="text-slate-700">
                {lead?.products_needed || "Hospitality supply package"}
              </span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatZar(quote.total)}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-slate-200">
            <span className="text-sm font-bold text-slate-900">Total (ZAR)</span>
            <span className="font-display text-xl font-bold text-slate-900 tabular-nums">
              {formatZar(quote.total)}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            <AppIcon name="printer" size={15} />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function CsvImportModal({
  defaultOwner,
  onClose,
  onImport,
}: {
  defaultOwner: string;
  onClose: () => void;
  onImport: (rows: Omit<Lead, "id" | "created_at">[]) => void;
}) {
  const [rawCsv, setRawCsv] = useState(
    "Business Name,Contact Person,Email,Phone,Type,Temperature,Stage,Estimated Value,Source\nSavanna Bush Lodge,Thandi Nkosi,thandi@savannalodge.co.za,+27 13 750 1120,Lodge,hot,new,29500,Referral"
  );
  const preview = useMemo(
    () => parseLeadsCsv(rawCsv, defaultOwner),
    [rawCsv, defaultOwner]
  );

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setRawCsv(reader.result);
    };
    reader.readAsText(file);
  }

  return (
    <Modal title="Import contacts from CSV" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-xs text-slate-500 leading-relaxed">
          Upload a `.csv` file or paste rows below. Columns: Business Name,
          Contact Person, Email, Phone, Type, Temperature, Stage, Value, Source.
        </p>

        <input
          type="file"
          accept=".csv,text/csv"
          onChange={handleFile}
          aria-label="Choose CSV file"
          className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border file:border-slate-200 file:bg-slate-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-100 cursor-pointer"
        />

        <textarea
          rows={5}
          value={rawCsv}
          onChange={(e) => setRawCsv(e.target.value)}
          aria-label="CSV rows input"
          className={`${inputCls} font-mono text-xs`}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="space-y-0.5">
            <span className="block text-xs font-semibold text-slate-700 tabular-nums">
              {preview.length} {preview.length === 1 ? "contact" : "contacts"} ready
              to import
            </span>
            {preview[0] && (
              <span className="block text-[11px] text-slate-500">
                Auto-formatted preview: {preview[0].business_name} · {preview[0].business_type}
                {preview[0].phone ? ` · ${preview[0].phone}` : ""}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={preview.length === 0}
              onClick={() => onImport(preview)}
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              Import {preview.length}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function ProductModal({
  existingProducts = [],
  onClose,
  onSave,
}: {
  existingProducts?: Product[];
  onClose: () => void;
  onSave: (payload: {
    name: string;
    sku: string | null;
    category: string | null;
    unit_price: number;
  }) => void;
}) {
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [sku, setSku] = useState(() => suggestProductSku(existingProducts, "", ""));
  const [skuTouched, setSkuTouched] = useState(false);
  const [unitPrice, setUnitPrice] = useState("0");

  const categoryOptions = useMemo<SmartOption[]>(() => {
    const cats = new Set<string>([
      "Bedding",
      "Bath linen",
      "Duvet inners",
      "Protection",
      "Amenities",
    ]);
    for (const p of existingProducts) {
      if (p.category) cats.add(p.category);
    }
    return Array.from(cats).map((c) => ({ id: `cat-${c}`, label: c }));
  }, [existingProducts]);

  function refreshAutoSku(nextCat: string, nextName: string) {
    if (!skuTouched) {
      setSku(suggestProductSku(existingProducts, nextCat, nextName));
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError("Product or service name is required.");
      return;
    }
    onSave({
      name: cleanName,
      sku: sku.trim().toUpperCase() || null,
      category: toSmartTitleCase(category) || null,
      unit_price: Math.max(0, Number(unitPrice || 0)),
    });
  }

  return (
    <Modal title="Add product or service" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prod-name" className={labelCls}>
              Product / service
            </label>
            <input
              id="prod-name"
              name="name"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                refreshAutoSku(category, e.target.value);
              }}
              placeholder="e.g. Percale duvet cover"
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="prod-cat" className={labelCls}>
              Category
            </label>
            <SmartCombobox
              id="prod-cat"
              name="category"
              value={category}
              onChangeValue={(val) => {
                setCategory(val);
                refreshAutoSku(val, name);
              }}
              onSelectOption={(opt) => {
                setCategory(opt.label);
                refreshAutoSku(opt.label, name);
              }}
              options={categoryOptions}
              placeholder="e.g. Bedding"
              className={inputCls}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prod-sku" className={labelCls}>
              SKU / code (auto-suggested)
            </label>
            <input
              id="prod-sku"
              name="sku"
              value={sku}
              onChange={(e) => {
                setSkuTouched(true);
                setSku(e.target.value);
              }}
              onBlur={() => setSku((v) => v.trim().toUpperCase())}
              placeholder="e.g. BED-101"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="prod-price"
                className="text-xs font-semibold text-slate-700"
              >
                Unit price (ZAR)
              </label>
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                {formatZar(Number(unitPrice || 0))}
              </span>
            </div>
            <input
              id="prod-price"
              name="unit_price"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              className={`${inputCls} tabular-nums`}
            />
          </div>
        </div>
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            Add product
          </button>
        </div>
      </form>
    </Modal>
  );
}

const LOST_REASONS: LostReason[] = [
  "Price",
  "Timing",
  "Competitor",
  "Unresponsive",
  "Other",
];

export function LostReasonModal({
  lead,
  onCancel,
  onConfirm,
}: {
  lead: Lead;
  onCancel: () => void;
  onConfirm: (reason: LostReason) => void;
}) {
  return (
    <Modal title={`Mark ${lead.business_name} as Lost`} onClose={onCancel}>
      <div className="space-y-5">
        <p className="text-sm text-slate-600 leading-relaxed">
          Capturing why a deal slipped turns lost opportunities into clear
          pipeline insights. Choose a reason below:
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {LOST_REASONS.map((reason) => (
            <button
              key={reason}
              type="button"
              onClick={() => onConfirm(reason)}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm font-semibold text-slate-800 hover:border-red-300 hover:bg-red-50 hover:text-red-700 cursor-pointer transition-colors"
            >
              {reason}
            </button>
          ))}
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Keep deal active
          </button>
        </div>
      </div>
    </Modal>
  );
}
