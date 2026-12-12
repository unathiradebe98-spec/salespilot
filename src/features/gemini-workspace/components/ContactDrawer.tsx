import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import type {
  ActivityItem,
  FollowUp,
  Lead,
  LeadTemperature,
  Quote,
  StageKey,
} from "../types/crm";
import { PIPELINE_STAGES, formatShortDate, formatZar } from "../utils/crm";
import {
  BACKDROP_TRANSITION,
  DRAWER_TRANSITION,
  POPOVER_TRANSITION,
} from "../utils/motion";
import { QUICK_LOG_SUGGESTIONS } from "../utils/smartInput";
import { AppIcon } from "./AppIcon";
import { QuoteStatusBadge } from "./Badges";
import { SmartCombobox, type SmartOption } from "./SmartCombobox";

export function ContactDrawer({
  lead,
  followUps,
  quotes,
  activities,
  staleDays,
  onClose,
  onUpdateLead,
  onChangeStage,
  onLogQuickActivity,
  onCompleteTask,
  onSnoozeTask,
  onOpenFullEdit,
  onCreateQuoteForLead,
  onCreateTaskForLead,
  onPrintQuote,
  onReviseQuote,
  onCopyText,
}: {
  lead: Lead | null;
  followUps: FollowUp[];
  quotes: Quote[];
  activities: ActivityItem[];
  staleDays?: number;
  onClose: () => void;
  onUpdateLead: (leadId: string, patch: Partial<Lead>, summary?: string) => void;
  onChangeStage: (lead: Lead, nextStage: StageKey) => void;
  onLogQuickActivity: (
    leadId: string,
    kind: "call" | "note",
    text: string
  ) => void;
  onCompleteTask: (task: FollowUp) => void;
  onSnoozeTask: (task: FollowUp, days: number) => void;
  onOpenFullEdit: (lead: Lead) => void;
  onCreateQuoteForLead: (lead: Lead) => void;
  onCreateTaskForLead: (lead: Lead) => void;
  onPrintQuote: (quote: Quote) => void;
  onReviseQuote: (quote: Quote) => void;
  onCopyText: (label: string, value: string) => void;
}) {
  const [quickText, setQuickText] = useState("");
  const [quickKind, setQuickKind] = useState<"call" | "note">("call");
  const [valueInput, setValueInput] = useState("");

  useEffect(() => {
    if (lead) {
      setValueInput(String(lead.estimated_value ?? 0));
      setQuickText("");
    }
  }, [lead]);

  useEffect(() => {
    if (!lead) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lead, onClose]);

  const leadTasks = lead ? followUps.filter((f) => f.lead_id === lead.id) : [];
  const leadQuotes = lead ? quotes.filter((q) => q.lead_id === lead.id) : [];
  const leadActivities = lead
    ? activities.filter((a) => a.lead_id === lead.id)
    : [];

  function handleQuickSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = quickText.trim();
    if (!trimmed || !lead) return;
    onLogQuickActivity(lead.id, quickKind, trimmed);
    setQuickText("");
  }

  function handleValueBlur() {
    if (!lead) return;
    const parsed = Math.max(0, Number(valueInput || 0));
    if (parsed !== Number(lead.estimated_value)) {
      onUpdateLead(
        lead.id,
        { estimated_value: parsed },
        `Updated deal value to ${formatZar(parsed)}`
      );
    }
  }

  return (
    <AnimatePresence>
      {lead && (
        <motion.div
          key="contact-drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={BACKDROP_TRANSITION}
          className="fixed inset-0 z-40 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={`${lead.business_name} details`}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={DRAWER_TRANSITION}
            className="w-full max-w-xl h-full bg-white border-l border-slate-200 shadow-2xl flex flex-col overflow-hidden"
          >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="font-display text-xl font-bold text-slate-900 truncate">
                {lead.business_name}
              </h2>
              {lead.business_type && (
                <span className="text-xs font-medium text-slate-500">
                  · {lead.business_type}
                </span>
              )}
              {lead.owner && (
                <span className="text-xs font-medium text-slate-500">
                  · {lead.owner}
                </span>
              )}
            </div>

            <div className="text-sm text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span>{lead.contact_person || "No contact name"}</span>

              {lead.phone && (
                <span className="inline-flex items-center gap-1">
                  <a
                    href={`tel:${lead.phone.replace(/\s+/g, "")}`}
                    onClick={() =>
                      onLogQuickActivity(
                        lead.id,
                        "call",
                        `Initiated call to ${lead.phone}`
                      )
                    }
                    className="font-mono text-xs text-blue-600 hover:underline"
                  >
                    {lead.phone}
                  </a>
                  <button
                    type="button"
                    onClick={() => onCopyText("Phone", lead.phone!)}
                    aria-label="Copy phone number"
                    title="Copy phone number"
                    className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                  >
                    <AppIcon name="copy" size={12} />
                  </button>
                </span>
              )}

              {lead.email && (
                <span className="inline-flex items-center gap-1">
                  <a
                    href={`mailto:${lead.email}`}
                    className="text-xs text-blue-600 hover:underline"
                  >
                    {lead.email}
                  </a>
                  <button
                    type="button"
                    onClick={() => onCopyText("Email", lead.email!)}
                    aria-label="Copy email address"
                    title="Copy email address"
                    className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                  >
                    <AppIcon name="copy" size={12} />
                  </button>
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenFullEdit(lead)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Edit fields
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close contact drawer"
              className="h-9 w-9 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
            >
              <AppIcon name="close" size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-7">
          {staleDays !== undefined && staleDays >= 7 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <AppIcon name="alert" size={14} className="text-amber-700" />
                <span>
                  Deal rot alert: no recorded touch in <strong>{staleDays} days</strong> and no open reminder.
                </span>
              </span>
              <button
                type="button"
                onClick={() => onCreateTaskForLead(lead)}
                className="font-semibold text-amber-950 underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Schedule now
              </button>
            </div>
          )}

          {/* Inline Stage, Temperature & Value Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Stage
              </label>
              <select
                aria-label="Drawer deal stage"
                value={lead.status}
                onChange={(e) =>
                  onChangeStage(lead, e.target.value as StageKey)
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none cursor-pointer"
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
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Temperature
              </span>
              <div className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-white border border-slate-200">
                {(["hot", "warm", "cold"] as LeadTemperature[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() =>
                      onUpdateLead(
                        lead.id,
                        { temperature: t },
                        `Changed temperature to ${t}`
                      )
                    }
                    className={`rounded-lg py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                      lead.temperature === t
                        ? t === "hot"
                          ? "bg-red-50 text-red-700"
                          : t === "warm"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-slate-100 text-slate-800"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="drawer-value"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
              >
                Value (ZAR)
              </label>
              <input
                id="drawer-value"
                type="number"
                min="0"
                step="100"
                value={valueInput}
                onChange={(e) => setValueInput(e.target.value)}
                onBlur={handleValueBlur}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-bold text-slate-900 tabular-nums focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {lead.status === "lost" && lead.lost_reason && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              Marked lost · Reason: <strong>{lead.lost_reason}</strong>
            </div>
          )}

          {/* 1-Line Quick Logger */}
          <form
            onSubmit={handleQuickSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                1-click quick log
              </span>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setQuickKind("call")}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                    quickKind === "call"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500"
                  }`}
                >
                  Log call
                </button>
                <button
                  type="button"
                  onClick={() => setQuickKind("note")}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                    quickKind === "note"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500"
                  }`}
                >
                  Quick note
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <SmartCombobox
                  value={quickText}
                  onChangeValue={setQuickText}
                  ariaLabel="Quick activity log note"
                  options={QUICK_LOG_SUGGESTIONS[quickKind].map(
                    (text, i): SmartOption => ({
                      id: `ql-${quickKind}-${i}`,
                      label: text,
                    })
                  )}
                  placeholder={
                    quickKind === "call"
                      ? "Type or pick: e.g. Spoke with buyer, requested revised quote..."
                      : "Type or pick: e.g. Prefers delivery on Tuesday mornings..."
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!quickText.trim()}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer shrink-0"
              >
                Log
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_LOG_SUGGESTIONS[quickKind].slice(0, 3).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onLogQuickActivity(lead.id, quickKind, preset)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 cursor-pointer"
                >
                  + {preset.split("—")[0].trim()}
                </button>
              ))}
            </div>
          </form>

          {/* Linked Follow-ups */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Follow-ups ({leadTasks.filter((t) => !t.completed_at).length} open)
              </h3>
              <button
                type="button"
                onClick={() => onCreateTaskForLead(lead)}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                + Schedule reminder
              </button>
            </div>

            {leadTasks.length > 0 ? (
              <div className="space-y-2.5">
                {leadTasks.map((task) => (
                  <div
                    key={task.id}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-semibold ${
                          task.completed_at
                            ? "line-through text-slate-400"
                            : "text-slate-900"
                        }`}
                      >
                        {task.title}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                        Due {formatShortDate(task.due_at)}
                      </div>
                    </div>

                    {!task.completed_at && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSnoozeTask(task, 1)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                        >
                          +1d
                        </button>
                        <button
                          type="button"
                          onClick={() => onCompleteTask(task)}
                          className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                        >
                          Done
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No follow-up tasks linked yet.
              </p>
            )}
          </div>

          {/* Linked Quotations */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Quotations ({leadQuotes.length})
              </h3>
              <button
                type="button"
                onClick={() => onCreateQuoteForLead(lead)}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                + New quote
              </button>
            </div>

            {leadQuotes.length > 0 ? (
              <div className="space-y-2.5">
                {leadQuotes.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        {q.quote_number}
                      </span>
                      <QuoteStatusBadge value={q.status} />
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatZar(q.total)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onReviseQuote(q)}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        Revise
                      </button>
                      <button
                        type="button"
                        onClick={() => onPrintQuote(q)}
                        aria-label={`Print quote ${q.quote_number}`}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        Print
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No quotations issued for this account yet.
              </p>
            )}
          </div>

          {/* Activity Timeline */}
          <div className="space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Activity history
            </h3>
            {lead.notes && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
                <span className="font-semibold text-slate-900">Account note: </span>
                {lead.notes}
              </div>
            )}
            <div className="space-y-3">
              {leadActivities.map((act) => (
                <motion.div
                  key={act.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={POPOVER_TRANSITION}
                  className="flex items-start gap-3 text-xs pb-3 border-b border-slate-100 last:border-b-0"
                >
                  <div className="h-7 w-7 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <AppIcon
                      name={
                        act.activity_type === "call"
                          ? "phone"
                          : act.activity_type === "note"
                          ? "note"
                          : act.activity_type === "task"
                          ? "tasks"
                          : "email"
                      }
                      size={13}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-800">
                      {act.summary}
                    </div>
                    <div className="text-slate-500 mt-0.5">{act.detail}</div>
                  </div>
                  <time className="text-slate-400 tabular-nums shrink-0">
                    {formatShortDate(act.occurred_at)}
                  </time>
                </motion.div>
              ))}
              {leadActivities.length === 0 && (
                <p className="text-xs text-slate-500">No activity recorded yet.</p>
              )}
            </div>
          </div>
        </div>
      </motion.aside>
    </motion.div>
      )}
    </AnimatePresence>
  );
}
