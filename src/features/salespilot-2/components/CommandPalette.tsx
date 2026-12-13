import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Lead, Product, Quote, WorkspaceSection } from "../types/crm";
import { formatZar } from "../utils/crm";
import { BACKDROP_TRANSITION, MODAL_TRANSITION } from "../utils/motion";
import { AppIcon, type AppIconName } from "./AppIcon";

interface CommandEntry {
  id: string;
  group: "Recent" | "Actions" | "Contacts" | "Quotations" | "Products";
  title: string;
  subtitle: string;
  meta?: string;
  icon: AppIconName;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  leads,
  recentLeadIds,
  quotes,
  products,
  onClose,
  onSelectLead,
  onNavigate,
  onOpenModal,
}: {
  open: boolean;
  leads: Lead[];
  recentLeadIds: string[];
  quotes: Quote[];
  products: Product[];
  onClose: () => void;
  onSelectLead: (lead: Lead) => void;
  onNavigate: (section: WorkspaceSection) => void;
  onOpenModal: (modal: "lead" | "followup" | "quote" | "product") => void;
}) {
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const activeItemRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (open) {
      activeItemRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [activeIdx, open]);

  const entries = useMemo<CommandEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const list: CommandEntry[] = [];

    if (!q && recentLeadIds.length > 0) {
      recentLeadIds
        .map((id) => leads.find((l) => l.id === id))
        .filter((l): l is Lead => Boolean(l))
        .slice(0, 3)
        .forEach((lead) => {
          list.push({
            id: `recent-${lead.id}`,
            group: "Recent",
            title: lead.business_name,
            subtitle: lead.contact_person || lead.email || "Recently opened",
            meta: formatZar(lead.estimated_value),
            icon: "clock",
            onSelect: () => {
              onClose();
              onSelectLead(lead);
            },
          });
        });
    }

    const actions: CommandEntry[] = [
      {
        id: "act-new-lead",
        group: "Actions",
        title: "Add new contact / deal",
        subtitle: "Create a lead and add it to the pipeline",
        meta: "Shortcut C",
        icon: "add",
        onSelect: () => {
          onClose();
          onOpenModal("lead");
        },
      },
      {
        id: "act-new-task",
        group: "Actions",
        title: "Schedule follow-up task",
        subtitle: "Set a dated reminder linked to a customer",
        meta: "Shortcut T",
        icon: "tasks",
        onSelect: () => {
          onClose();
          onOpenModal("followup");
        },
      },
      {
        id: "act-new-quote",
        group: "Actions",
        title: "Create quotation from catalogue",
        subtitle: "Select products and auto-calculate ZAR total",
        meta: "Shortcut Q",
        icon: "quotes",
        onSelect: () => {
          onClose();
          onOpenModal("quote");
        },
      },
    ];

    actions.forEach((a) => {
      if (
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.subtitle.toLowerCase().includes(q)
      ) {
        list.push(a);
      }
    });

    leads
      .filter(
        (l) =>
          !q ||
          l.business_name.toLowerCase().includes(q) ||
          (l.contact_person || "").toLowerCase().includes(q) ||
          (l.email || "").toLowerCase().includes(q)
      )
      .slice(0, 6)
      .forEach((lead) => {
        list.push({
          id: `lead-${lead.id}`,
          group: "Contacts",
          title: lead.business_name,
          subtitle: lead.contact_person || lead.email || "No primary contact",
          meta: formatZar(lead.estimated_value),
          icon: "contacts",
          onSelect: () => {
            onClose();
            onSelectLead(lead);
          },
        });
      });

    quotes
      .filter(
        (qt) =>
          !q ||
          qt.quote_number.toLowerCase().includes(q) ||
          qt.business_name.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .forEach((qt) => {
        list.push({
          id: `quote-${qt.id}`,
          group: "Quotations",
          title: `${qt.quote_number} · ${qt.business_name}`,
          subtitle: `Status: ${qt.status}`,
          meta: formatZar(qt.total),
          icon: "quotes",
          onSelect: () => {
            onClose();
            onNavigate("Quotations");
          },
        });
      });

    products
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          (p.sku || "").toLowerCase().includes(q)
      )
      .slice(0, 4)
      .forEach((prod) => {
        list.push({
          id: `prod-${prod.id}`,
          group: "Products",
          title: prod.name,
          subtitle: prod.sku || prod.category || "Catalogue item",
          meta: formatZar(prod.unit_price),
          icon: "products",
          onSelect: () => {
            onClose();
            onNavigate("Products & services");
          },
        });
      });

    return list;
  }, [
    query,
    leads,
    recentLeadIds,
    quotes,
    products,
    onClose,
    onSelectLead,
    onNavigate,
    onOpenModal,
  ]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => (entries.length ? (i + 1) % entries.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) =>
        entries.length ? (i - 1 + entries.length) % entries.length : 0
      );
    } else if (e.key === "Enter" && entries[activeIdx]) {
      e.preventDefault();
      entries[activeIdx].onSelect();
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="command-palette-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={BACKDROP_TRANSITION}
          className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-slate-900/45 backdrop-blur-[2px] p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            onKeyDown={handleKeyDown}
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -6 }}
            transition={MODAL_TRANSITION}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5">
          <AppIcon name="search" size={18} className="text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to recent, contact, quote, product, or action..."
            aria-label="Command palette search"
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-lg border border-slate-200 px-2 py-1 font-mono text-[11px] text-slate-500 hover:bg-slate-50 cursor-pointer"
          >
            ESC
          </button>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2.5 space-y-1">
          {entries.map((entry, idx) => {
            const active = idx === activeIdx;
            return (
              <button
                key={entry.id}
                ref={active ? activeItemRef : undefined}
                type="button"
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={entry.onSelect}
                className={`w-full flex items-center justify-between gap-4 rounded-xl px-3.5 py-2.5 text-left cursor-pointer transition-colors duration-150 ${
                  active ? "bg-blue-50 text-blue-950" : "hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 transition-colors duration-150 ${
                      active
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    <AppIcon name={entry.icon} size={15} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {entry.title}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {entry.group} · {entry.subtitle}
                    </div>
                  </div>
                </div>
                {entry.meta && (
                  <span className="text-xs font-semibold text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                    {entry.meta}
                  </span>
                )}
              </button>
            );
          })}

          {entries.length === 0 && (
            <div className="py-10 text-center text-sm text-slate-500">
              No matching contacts, quotes, products, or actions.
            </div>
          )}
        </div>
      </motion.section>
    </motion.div>
      )}
    </AnimatePresence>
  );
}
