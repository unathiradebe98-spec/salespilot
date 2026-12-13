import type { LeadTemperature, Quote, StageKey } from "../types/crm";

const TEMP_STYLES: Record<LeadTemperature, string> = {
  hot: "bg-red-50 text-red-700 border-red-200/80",
  warm: "bg-amber-50 text-amber-800 border-amber-200/80",
  cold: "bg-slate-100 text-slate-700 border-slate-200",
};

const STAGE_STYLES: Record<StageKey, { label: string; cls: string }> = {
  new: { label: "New lead", cls: "bg-blue-50 text-blue-700 border-blue-200/80" },
  contacted: {
    label: "Contact made",
    cls: "bg-amber-50 text-amber-800 border-amber-200/80",
  },
  quoted: {
    label: "Quote sent",
    cls: "bg-violet-50 text-violet-700 border-violet-200/80",
  },
  negotiation: {
    label: "Negotiation",
    cls: "bg-sky-50 text-sky-700 border-sky-200/80",
  },
  won: {
    label: "Won",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  },
  lost: { label: "Lost", cls: "bg-red-50 text-red-700 border-red-200/80" },
};

const QUOTE_STYLES: Record<Quote["status"], string> = {
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  sent: "bg-blue-50 text-blue-700 border-blue-200/80",
  accepted: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  rejected: "bg-red-50 text-red-700 border-red-200/80",
  expired: "bg-amber-50 text-amber-800 border-amber-200/80",
};

export function TemperatureBadge({ value }: { value: LeadTemperature }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs font-semibold capitalize whitespace-nowrap ${TEMP_STYLES[value]}`}
    >
      {value}
    </span>
  );
}

export function StageBadge({ value }: { value: StageKey }) {
  const cfg = STAGE_STYLES[value] || STAGE_STYLES.new;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs font-semibold whitespace-nowrap ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

export function QuoteStatusBadge({ value }: { value: Quote["status"] }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs font-semibold capitalize whitespace-nowrap ${QUOTE_STYLES[value]}`}
    >
      {value}
    </span>
  );
}
