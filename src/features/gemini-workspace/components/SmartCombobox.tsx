import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { POPOVER_TRANSITION } from "../utils/motion";
import { filterSuggestions } from "../utils/smartInput";

export interface SmartOption<T = unknown> {
  id: string;
  label: string;
  meta?: string;
  rightText?: string;
  payload?: T;
}

export function SmartCombobox<T = unknown>({
  id,
  name,
  value,
  onChangeValue,
  options,
  onSelectOption,
  placeholder,
  ariaLabel,
  autoComplete,
  allowFreeText = true,
  required = false,
  className = "",
  onBlurFormat,
  emptyText = "No matching suggestions",
}: {
  id?: string;
  name?: string;
  value: string;
  onChangeValue: (next: string) => void;
  options: SmartOption<T>[];
  onSelectOption?: (option: SmartOption<T>) => void;
  placeholder?: string;
  ariaLabel?: string;
  autoComplete?: string;
  allowFreeText?: boolean;
  required?: boolean;
  className?: string;
  onBlurFormat?: () => void;
  emptyText?: string;
}) {
  const autoId = useId();
  const listboxId = `${id || autoId}-listbox`;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  const matches = useMemo(
    () =>
      filterSuggestions(
        options,
        value,
        (opt) => `${opt.label} ${opt.meta || ""}`,
        7
      ),
    [options, value]
  );

  useEffect(() => {
    setActiveIdx(0);
  }, [value, open]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onOutside);
    return () => window.removeEventListener("mousedown", onOutside);
  }, [open]);

  function commitOption(opt: SmartOption<T>) {
    onChangeValue(opt.label);
    onSelectOption?.(opt);
    setOpen(false);
  }

  return (
    <div ref={wrapperRef} className="relative">
      <input
        id={id}
        name={name}
        type="text"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open && matches.length > 0}
        aria-controls={listboxId}
        aria-autocomplete="list"
        autoComplete={autoComplete || "off"}
        required={required}
        value={value}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChangeValue(e.target.value);
          setOpen(true);
        }}
        onBlur={() => {
          onBlurFormat?.();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActiveIdx((i) =>
              matches.length ? (i + 1) % matches.length : 0
            );
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
            setActiveIdx((i) =>
              matches.length ? (i - 1 + matches.length) % matches.length : 0
            );
          } else if (e.key === "Enter" && open && matches[activeIdx]) {
            if (!allowFreeText || value.trim() !== matches[activeIdx].label) {
              e.preventDefault();
              commitOption(matches[activeIdx]);
            }
          } else if (e.key === "Escape" && open) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }
        }}
        className={
          className ||
          "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
        }
      />

      <AnimatePresence>
        {open && (matches.length > 0 || (!allowFreeText && value.trim())) && (
          <motion.div
            key="combobox-popover"
            id={listboxId}
            role="listbox"
            initial={{ opacity: 0, y: -4, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.99 }}
            transition={POPOVER_TRANSITION}
            className="absolute left-0 right-0 mt-1.5 z-30 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl divide-y divide-slate-100 origin-top"
          >
            {matches.length > 0 ? (
              matches.map((opt, idx) => (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={idx === activeIdx}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    commitOption(opt);
                  }}
                  onMouseEnter={() => setActiveIdx(idx)}
                  className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 cursor-pointer transition-colors duration-150 ${
                    idx === activeIdx ? "bg-blue-50" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {opt.label}
                    </div>
                    {opt.meta && (
                      <div className="text-[11px] text-slate-500 truncate">
                        {opt.meta}
                      </div>
                    )}
                  </div>
                  {opt.rightText && (
                    <span className="text-xs font-semibold text-slate-700 tabular-nums shrink-0">
                      {opt.rightText}
                    </span>
                  )}
                </button>
              ))
            ) : (
              <div className="px-3.5 py-2.5 text-xs text-slate-500">
                {emptyText}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
