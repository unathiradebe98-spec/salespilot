import { useState } from "react";
import { motion } from "motion/react";
import type { Lead, StageKey } from "../types/crm";
import {
  NEXT_STAGE_MAP,
  PIPELINE_STAGES,
  filterWonArchive,
  formatZar,
} from "../utils/crm";
import { CARD_LAYOUT_TRANSITION } from "../utils/motion";
import { TemperatureBadge } from "./Badges";

export function PipelineBoard({
  leads,
  compact,
  showAllWon,
  staleMap,
  onToggleShowAllWon,
  onMoveStage,
  onOpenDrawer,
}: {
  leads: Lead[];
  compact: boolean;
  showAllWon: boolean;
  staleMap?: Map<string, number>;
  onToggleShowAllWon: () => void;
  onMoveStage: (lead: Lead, nextStage: StageKey) => void;
  onOpenDrawer: (lead: Lead) => void;
}) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropStage, setDropStage] = useState<StageKey | null>(null);
  const [expandedCols, setExpandedCols] = useState<Record<string, boolean>>({});

  const { visibleLeads, archivedWonCount } = filterWonArchive(leads, showAllWon);

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto pb-2 -mx-1 px-1">
        <div className="grid grid-cols-5 gap-4 min-w-[920px] xl:min-w-0">
          {PIPELINE_STAGES.map((stage) => {
            const items = visibleLeads.filter((l) => l.status === stage.key);
            const stageTotal = items.reduce(
              (sum, l) => sum + Number(l.estimated_value || 0),
              0
            );
            const columnCap = compact ? 3 : expandedCols[stage.key] ? items.length : 15;
            const visibleItems = items.slice(0, columnCap);
            const isDropTarget = dropStage === stage.key;

            return (
              <div
                key={stage.key}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dropStage !== stage.key) setDropStage(stage.key);
                }}
                onDragLeave={() => {
                  if (dropStage === stage.key) setDropStage(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDropStage(null);
                  const id = e.dataTransfer.getData("text/plain") || draggingId;
                  setDraggingId(null);
                  if (!id) return;
                  const target = leads.find((l) => l.id === id);
                  if (target && target.status !== stage.key) {
                    onMoveStage(target, stage.key);
                  }
                }}
                className={`rounded-xl border p-3.5 flex flex-col gap-3 min-h-[220px] transition-all duration-150 ${
                  isDropTarget
                    ? "border-blue-400 bg-blue-50/70 ring-2 ring-blue-200/70 scale-[1.005]"
                    : "border-slate-200/80 bg-slate-50/75"
                }`}
              >
                <div className="pb-3 border-b border-slate-200/80 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-xs font-bold text-slate-900">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${stage.dotClass}`}
                        aria-hidden="true"
                      />
                      <span>{stage.label}</span>
                    </span>
                    <span className="text-xs font-semibold text-slate-500 tabular-nums">
                      {items.length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500 tabular-nums">
                      {formatZar(stageTotal)}
                    </span>
                    {stage.key === "won" && (archivedWonCount > 0 || showAllWon) && (
                      <button
                        type="button"
                        onClick={onToggleShowAllWon}
                        className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap cursor-pointer"
                      >
                        {showAllWon
                          ? "30d only"
                          : `+${archivedWonCount} older`}
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-3 flex-1">
                  {visibleItems.map((lead) => {
                    const nextStage = NEXT_STAGE_MAP[lead.status];
                    const nextLabel = nextStage
                      ? PIPELINE_STAGES.find((s) => s.key === nextStage)?.label
                      : null;
                    const idleDays = staleMap?.get(lead.id);

                    return (
                      <motion.div
                        key={lead.id}
                        layout="position"
                        transition={CARD_LAYOUT_TRANSITION}
                        draggable
                        onDragStart={(e) => {
                          setDraggingId(lead.id);
                          (e as unknown as React.DragEvent<HTMLDivElement>).dataTransfer.setData("text/plain", lead.id);
                          (e as unknown as React.DragEvent<HTMLDivElement>).dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDropStage(null);
                        }}
                        className={`rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs space-y-2.5 hover:border-blue-300 hover:shadow-md hover:-translate-y-0.5 transition-all duration-150 cursor-grab active:cursor-grabbing ${
                          draggingId === lead.id ? "opacity-50 scale-[0.98]" : ""
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onOpenDrawer(lead)}
                          className="text-left text-sm font-semibold text-slate-900 hover:text-blue-600 leading-snug line-clamp-2 cursor-pointer"
                        >
                          {lead.business_name}
                        </button>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900 tabular-nums">
                            {formatZar(lead.estimated_value)}
                          </span>
                          <TemperatureBadge value={lead.temperature} />
                        </div>

                        {(lead.contact_person || idleDays !== undefined) && (
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-slate-500 truncate">
                              {lead.contact_person || ""}
                            </span>
                            {idleDays !== undefined && (
                              <span className="font-semibold text-amber-700 tabular-nums shrink-0">
                                {idleDays}d idle
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex items-center gap-1.5 pt-0.5">
                          <select
                            aria-label={`Change stage for ${lead.business_name}`}
                            value={lead.status}
                            onChange={(e) =>
                              onMoveStage(lead, e.target.value as StageKey)
                            }
                            className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 focus:border-blue-500 focus:outline-none cursor-pointer"
                          >
                            {PIPELINE_STAGES.map((s) => (
                              <option key={s.key} value={s.key}>
                                {s.label}
                              </option>
                            ))}
                            <option value="lost">Lost</option>
                          </select>

                          {nextStage && nextLabel && (
                            <button
                              type="button"
                              onClick={() => onMoveStage(lead, nextStage)}
                              title={`Advance to ${nextLabel}`}
                              aria-label={`Advance ${lead.business_name} to ${nextLabel}`}
                              className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              →
                            </button>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}

                  {compact && items.length > 3 && (
                    <div className="py-1.5 text-center text-xs font-medium text-slate-500">
                      + {items.length - 3} more deals
                    </div>
                  )}

                  {!compact && items.length > 15 && !expandedCols[stage.key] && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCols((prev) => ({
                          ...prev,
                          [stage.key]: true,
                        }))
                      }
                      className="w-full py-1.5 text-center text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                    >
                      Show all {items.length} deals
                    </button>
                  )}

                  {items.length === 0 && (
                    <div className="py-6 text-center text-xs text-slate-400">
                      Drop or move deals here
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
