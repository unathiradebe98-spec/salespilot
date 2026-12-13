import type { Lead, Product, Quote, StageKey } from "../types/crm";

const CONSUMER_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.za",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "me.com",
  "proton.me",
  "protonmail.com",
  "webmail.co.za",
  "mweb.co.za",
]);

const KEEP_UPPER = new Set(["sa", "za", "uk", "us", "bb", "b&b", "vat", "vip"]);
const KEEP_LOWER = new Set(["of", "and", "the", "van", "der", "de", "du"]);

export function toSmartTitleCase(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  return cleaned
    .split(" ")
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (KEEP_UPPER.has(lower)) return word.toUpperCase();
      if (index > 0 && KEEP_LOWER.has(lower)) return lower;
      if (/^[A-Z0-9]{2,5}$/.test(word) && word !== word.toLowerCase()) {
        return word;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

export function formatZaPhone(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return trimmed;

  // Normalize South African local 0XXXXXXXXX -> +27 XX XXX XXXX
  if (!hasPlus && digits.length === 10 && digits.startsWith("0")) {
    const rest = digits.slice(1);
    return `+27 ${rest.slice(0, 2)} ${rest.slice(2, 5)} ${rest.slice(5, 9)}`;
  }

  // Normalize 27XXXXXXXXX (11 digits) -> +27 XX XXX XXXX
  if (digits.length === 11 && digits.startsWith("27")) {
    const rest = digits.slice(2);
    return `+27 ${rest.slice(0, 2)} ${rest.slice(2, 5)} ${rest.slice(5, 9)}`;
  }

  // Handle +270XXXXXXXXX typo (dropped leading 0 after +27)
  if (digits.length === 12 && digits.startsWith("270")) {
    const rest = digits.slice(3);
    return `+27 ${rest.slice(0, 2)} ${rest.slice(2, 5)} ${rest.slice(5, 9)}`;
  }

  // Clean spacing for international numbers when user typed + prefix
  if (hasPlus && digits.length >= 8) {
    if (digits.startsWith("1") && digits.length === 11) {
      return `+1 ${digits.slice(1, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
    }
    return `+${digits.slice(0, 2)} ${digits.slice(2).replace(/(\d{3})(\d{3})(\d+)/, "$1 $2 $3")}`.trim();
  }

  return trimmed;
}

export function formatEmailInput(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, "");
}

export function deriveProfileFromEmail(email: string): {
  contactSuggestion: string;
  businessSuggestion: string;
} {
  const normalized = formatEmailInput(email);
  const atIdx = normalized.indexOf("@");
  if (atIdx <= 0) return { contactSuggestion: "", businessSuggestion: "" };

  const localPart = normalized.slice(0, atIdx);
  const domainPart = normalized.slice(atIdx + 1);

  const genericPrefixes = new Set([
    "info",
    "sales",
    "hello",
    "bookings",
    "reservations",
    "admin",
    "contact",
    "accounts",
    "support",
    "procurement",
  ]);
  const cleanedLocal = localPart.replace(/\+.*/, "");
  const contactSuggestion = genericPrefixes.has(cleanedLocal)
    ? ""
    : toSmartTitleCase(cleanedLocal.replace(/[._-]+/g, " "));

  if (!domainPart || !domainPart.includes(".") || CONSUMER_EMAIL_DOMAINS.has(domainPart)) {
    return { contactSuggestion, businessSuggestion: "" };
  }

  const hostSegments = domainPart.split(".");
  // Strip common SLDs like co.za, org.za, com, net
  const primarySegment = hostSegments[0] || "";
  const businessSuggestion = primarySegment
    ? toSmartTitleCase(primarySegment.replace(/[-_]+/g, " "))
    : "";

  return { contactSuggestion, businessSuggestion };
}

export function inferBusinessType(businessName: string): string {
  const name = businessName.toLowerCase();
  if (!name.trim()) return "";
  if (/\b(lodge|safari|safaris|bush|camp|cabin|cabins|retreat|retreats)\b/.test(name)) {
    return "Lodge";
  }
  if (/\b(guesthouse|guest house|villa|villas|manor|cottage|cottages|b&b|bnb|suites)\b/.test(name)) {
    return "Guesthouse";
  }
  if (/\b(hotel|hotels|resort|resorts|inn)\b/.test(name)) {
    return "Hotel";
  }
  if (/\b(airbnb|stay|stays|apartments|apartment|lofts|loft)\b/.test(name)) {
    return "Airbnb";
  }
  if (/\b(group|holdings|estates|estate|hospitality|properties|living)\b/.test(name)) {
    return "Property group";
  }
  if (/\b(retail|store|shop|boutique|trading|homeware)\b/.test(name)) {
    return "Retail";
  }
  return "";
}

export function findDuplicateLead(
  leads: Lead[],
  businessName: string,
  email: string,
  excludeId?: string
): Lead | undefined {
  const normBiz = businessName.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  const normEmail = formatEmailInput(email);

  if (!normBiz && !normEmail) return undefined;

  return leads.find((lead) => {
    if (excludeId && lead.id === excludeId) return false;
    if (normEmail && lead.email && formatEmailInput(lead.email) === normEmail) {
      return true;
    }
    if (normBiz.length >= 4) {
      const candidate = lead.business_name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      if (candidate === normBiz) return true;
    }
    return false;
  });
}

export function getNextQuoteNumber(
  quotes: Quote[],
  initialQuote?: Quote | null
): string {
  if (initialQuote) {
    const revMatch = initialQuote.quote_number.match(/^(.*?)-R(\d+)$/i);
    if (revMatch) {
      return `${revMatch[1]}-R${Number(revMatch[2]) + 1}`;
    }
    return `${initialQuote.quote_number}-R2`;
  }

  let maxNum = 1048;
  for (const q of quotes) {
    const m = q.quote_number.match(/SP-(\d+)/i);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `SP-${maxNum + 1}`;
}

export function suggestProductSku(
  products: Product[],
  category: string,
  name: string
): string {
  const source = (category.trim() || name.trim()).replace(/[^a-zA-Z]/g, "");
  const prefix = (source.slice(0, 3) || "PRD").toUpperCase();

  let maxCode = 100;
  for (const p of products) {
    if (!p.sku) continue;
    const m = p.sku.toUpperCase().match(new RegExp(`^${prefix}-(\\d+)`));
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxCode) maxCode = n;
    }
  }
  return `${prefix}-${maxCode + 1}`;
}

export function getTaskTitleSuggestions(lead?: Lead): string[] {
  const biz = lead?.business_name;
  const stage: StageKey | undefined = lead?.status;

  if (stage === "quoted") {
    return [
      biz ? `Confirm receipt of quotation — ${biz}` : "Confirm receipt of quotation",
      "Follow up on pricing & delivery schedule",
      "Check approval sign-off date",
    ];
  }
  if (stage === "negotiation") {
    return [
      biz ? `Finalise volume discount — ${biz}` : "Finalise volume discount",
      "Confirm payment terms & PO number",
      "Lock in installation / delivery window",
    ];
  }
  if (stage === "contacted") {
    return [
      "Send product sample kit & brochure",
      "Prepare itemised hospitality quotation",
      "Confirm room count & linen sizes",
    ];
  }
  return [
    biz ? `Discovery call with ${biz}` : "Discovery call & requirements check",
    "Send welcome catalogue & price guide",
    "Confirm decision-maker contact details",
  ];
}

export function computeDateOffsetString(
  daysFromNow: number,
  baseDate: Date = new Date()
): string {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + daysFromNow);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getNextMondayString(baseDate: Date = new Date()): string {
  const day = baseDate.getDay(); // 0 Sun .. 6 Sat
  const diff = day === 0 ? 1 : 8 - day;
  return computeDateOffsetString(diff, baseDate);
}

export function filterSuggestions<T>(
  items: T[],
  query: string,
  getText: (item: T) => string,
  limit = 7
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return items.slice(0, limit);

  const starts: T[] = [];
  const contains: T[] = [];
  for (const item of items) {
    const text = getText(item).toLowerCase();
    if (text.startsWith(q)) {
      starts.push(item);
    } else if (text.includes(q)) {
      contains.push(item);
    }
  }
  return [...starts, ...contains].slice(0, limit);
}

export const QUICK_LOG_SUGGESTIONS: Record<"call" | "note", string[]> = {
  call: [
    "Left voicemail — will follow up tomorrow morning",
    "Spoke with buyer — requested updated quotation",
    "Confirmed room count and delivery lead time",
    "Line busy — sent WhatsApp / email check-in",
  ],
  note: [
    "Prefers Tuesday/Thursday morning deliveries",
    "Seasonal restock planned for next month",
    "Approved fabric sample — awaiting finance sign-off",
    "Budget approved — send invoice on PO receipt",
  ],
};
