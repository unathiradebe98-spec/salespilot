import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Lead } from "../types/crm";
import {
  computeLostReasons,
  computeMonthlyTrend,
  computePipelineFunnel,
  computeSources,
  formatZar,
} from "../utils/crm";
import { EASE_OUT_EXPO, POPOVER_TRANSITION } from "../utils/motion";

export function TrendChart({ leads }: { leads: Lead[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const months = computeMonthlyTrend(leads);
  const peak = Math.max(...months.map((m) => m.value));
  const max = peak > 0 ? Math.ceil(peak / 10000) * 10000 : 50000;

  const chartLeft = 72;
  const chartRight = 564;
  const chartTop = 24;
  const chartBottom = 166;
  const spanX = (chartRight - chartLeft) / Math.max(1, months.length - 1);

  const pts = months.map((m, i) => ({
    x: chartLeft + i * spanX,
    y: chartBottom - (m.value / max) * (chartBottom - chartTop),
    ...m,
  }));

  const linePath = pts.reduce((acc, pt, i) => {
    if (i === 0) return `M ${pt.x} ${pt.y}`;
    const prev = pts[i - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, "");

  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${chartBottom} L ${pts[0].x} ${chartBottom} Z`;

  return (
    <div className="w-full">
      <svg
        className="w-full h-56 block overflow-visible"
        viewBox="0 0 590 205"
        role="img"
        aria-label="Estimated lead value by month"
      >
        <defs>
          <linearGradient id="spTrendFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0.20" />
            <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 0.33, 0.66, 1].map((t) => {
          const y = chartBottom - t * (chartBottom - chartTop);
          return (
            <g key={t}>
              <line
                x1={chartLeft - 8}
                x2={chartRight}
                y1={y}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray={t === 0 ? undefined : "4 4"}
                strokeWidth="1"
              />
              <text
                x={chartLeft - 14}
                y={y + 4}
                textAnchor="end"
                fill="#64748b"
                fontSize="11"
                className="tabular-nums"
              >
                {formatZar(Math.round(max * t))}
              </text>
            </g>
          );
        })}

        <motion.path
          d={areaPath}
          fill="url(#spTrendFill)"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
        />
        <motion.path
          d={linePath}
          fill="none"
          stroke="#2563eb"
          strokeWidth="2.5"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
        />

        {pts.map((pt, idx) => {
          const active = hoverIdx === idx;
          return (
            <g
              key={pt.key}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
            >
              {active && (
                <line
                  x1={pt.x}
                  x2={pt.x}
                  y1={chartTop}
                  y2={chartBottom}
                  stroke="#93c5fd"
                  strokeDasharray="3 3"
                  strokeWidth="1.2"
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={active ? 6 : 4}
                fill="#ffffff"
                stroke="#2563eb"
                strokeWidth="2.4"
                className="transition-all duration-150"
              />
              <circle cx={pt.x} cy={pt.y} r="20" fill="transparent" />
              <text
                x={pt.x}
                y={192}
                textAnchor="middle"
                fill={active ? "#0f172a" : "#64748b"}
                fontWeight={active ? "600" : "500"}
                fontSize="12"
                className="transition-colors duration-150"
              >
                {pt.label}
              </text>
            </g>
          );
        })}

        <AnimatePresence>
          {hoverIdx !== null && (
            <motion.g
              key="trend-tooltip"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={POPOVER_TRANSITION}
              transform={`translate(${Math.min(
                Math.max(pts[hoverIdx].x - 56, chartLeft),
                chartRight - 112
              )}, ${Math.max(pts[hoverIdx].y - 38, 4)})`}
            >
              <rect width="112" height="28" rx="7" fill="#0f172a" />
              <text
                x="56"
                y="18"
                textAnchor="middle"
                fill="#ffffff"
                fontSize="11.5"
                fontWeight="600"
                className="tabular-nums"
              >
                {pts[hoverIdx].label}: {formatZar(pts[hoverIdx].value)}
              </text>
            </motion.g>
          )}
        </AnimatePresence>
      </svg>
    </div>
  );
}

export function SourceDonut({ leads }: { leads: Lead[] }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const sources = computeSources(leads);
  const total = leads.length;
  const r = 48;
  const circumference = 2 * Math.PI * r;
  let offset = 0;

  if (total === 0) {
    return (
      <div className="py-10 text-center text-sm text-slate-500">
        No lead sources recorded yet.
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
      <svg
        width="136"
        height="136"
        viewBox="0 0 136 136"
        role="img"
        aria-label="Lead acquisition sources"
        className="shrink-0"
      >
        <circle
          cx="68"
          cy="68"
          r={r}
          fill="none"
          stroke="#f1f5f9"
          strokeWidth="18"
        />
        {sources.map((s) => {
          const share = total > 0 ? s.count / total : 0;
          const dash = share * circumference;
          const dashOffset = -offset;
          offset += dash;
          const isActive = hovered === s.name;
          return (
            <circle
              key={s.name}
              cx="68"
              cy="68"
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={isActive ? 21 : 18}
              strokeDasharray={`${Math.max(0, dash - 2.5)} ${circumference}`}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 68 68)"
              className="transition-all duration-150 cursor-pointer"
              onMouseEnter={() => setHovered(s.name)}
              onMouseLeave={() => setHovered(null)}
            />
          );
        })}
        <text
          x="68"
          y="64"
          textAnchor="middle"
          fontSize="22"
          fontWeight="700"
          fill="#0f172a"
          className="tabular-nums"
        >
          {hovered
            ? sources.find((s) => s.name === hovered)?.count ?? total
            : total}
        </text>
        <text
          x="68"
          y="82"
          textAnchor="middle"
          fontSize="11.5"
          fill="#64748b"
        >
          {hovered || "Total leads"}
        </text>
      </svg>

      <div className="flex-1 w-full space-y-2.5">
        {sources.map((s) => {
          const active = hovered === s.name;
          return (
            <div
              key={s.name}
              onMouseEnter={() => setHovered(s.name)}
              onMouseLeave={() => setHovered(null)}
              className={`flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-lg text-sm cursor-pointer transition-colors ${
                active ? "bg-slate-100 text-slate-900" : "text-slate-600"
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0 truncate">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: s.color }}
                  aria-hidden="true"
                />
                <span className="truncate">{s.name}</span>
              </span>
              <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                {s.pct}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PipelineFunnelChart({ leads }: { leads: Lead[] }) {
  const funnel = computePipelineFunnel(leads);
  const maxCount = Math.max(1, funnel[0]?.reachedCount || 1);

  return (
    <div className="space-y-3.5">
      {funnel.map((stage) => {
        const widthPct = Math.max(8, Math.round((stage.reachedCount / maxCount) * 100));
        return (
          <div key={stage.key} className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-slate-800">{stage.label}</span>
              <span className="text-slate-600 tabular-nums">
                {stage.reachedCount} reached ({stage.pct}%) · {stage.currentCount} active
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                className="h-full rounded-full origin-left transition-[width] duration-300 ease-out"
                style={{ width: `${widthPct}%`, backgroundColor: stage.color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function LostReasonsChart({ leads }: { leads: Lead[] }) {
  const reasons = computeLostReasons(leads);
  if (reasons.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-slate-500">
        No deals marked Lost yet. Capture a reason whenever a deal slips.
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {reasons.map((item) => (
        <div key={item.reason} className="space-y-1.5">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-slate-800">{item.reason}</span>
            <span className="text-slate-600 tabular-nums">
              {item.count} {item.count === 1 ? "deal" : "deals"} · {formatZar(item.value)} ({item.pct}%)
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
              className="h-full rounded-full bg-red-500 origin-left transition-[width] duration-300 ease-out"
              style={{ width: `${Math.max(10, item.pct)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

