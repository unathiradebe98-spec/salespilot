import assert from "node:assert/strict";
import test from "node:test";
import { INITIAL_LEADS, INITIAL_PRODUCTS, INITIAL_QUOTES } from "../data/seed";
import {
  computeDateOffsetString,
  deriveProfileFromEmail,
  filterSuggestions,
  findDuplicateLead,
  formatZaPhone,
  getNextMondayString,
  getNextQuoteNumber,
  getTaskTitleSuggestions,
  inferBusinessType,
  suggestProductSku,
  toSmartTitleCase,
} from "./smartInput";

test("formatZaPhone normalizes SA mobile and landline digits cleanly", () => {
  assert.equal(formatZaPhone("0821234567"), "+27 82 123 4567");
  assert.equal(formatZaPhone("27821234567"), "+27 82 123 4567");
  assert.equal(formatZaPhone("+270114567890"), "+27 11 456 7890");
  assert.equal(formatZaPhone("+447911123456"), "+44 791 112 3456");
});

test("toSmartTitleCase formats multi-word names and preserves uppercase codes", () => {
  assert.equal(
    toSmartTitleCase("  savanna   bush   lodge "),
    "Savanna Bush Lodge"
  );
  assert.equal(toSmartTitleCase("cape town b&b"), "Cape Town B&B");
});

test("deriveProfileFromEmail extracts contact and corporate workspace while skipping consumer domains", () => {
  const work = deriveProfileFromEmail("thabo.mokoena@bushveld-lodges.co.za");
  assert.equal(work.contactSuggestion, "Thabo Mokoena");
  assert.equal(work.businessSuggestion, "Bushveld Lodges");

  const consumer = deriveProfileFromEmail("nomsa@gmail.com");
  assert.equal(consumer.contactSuggestion, "Nomsa");
  assert.equal(consumer.businessSuggestion, "");

  const generic = deriveProfileFromEmail("reservations@copperleaf.co.za");
  assert.equal(generic.contactSuggestion, "");
  assert.equal(generic.businessSuggestion, "Copperleaf");
});

test("inferBusinessType classifies hospitality business names accurately", () => {
  assert.equal(inferBusinessType("Savanna Bush Lodge"), "Lodge");
  assert.equal(inferBusinessType("Bauer Guesthouse"), "Guesthouse");
  assert.equal(inferBusinessType("Cape Waterfront Hotel"), "Hotel");
  assert.equal(inferBusinessType("Nala Stays"), "Airbnb");
  assert.equal(
    inferBusinessType("Northstar Hospitality Group"),
    "Property group"
  );
});

test("findDuplicateLead detects existing accounts by email or normalized business name", () => {
  const cederberg = INITIAL_LEADS.find((l) =>
    l.business_name.includes("Cederberg")
  )!;
  assert.ok(cederberg.email);

  const byEmail = findDuplicateLead(
    INITIAL_LEADS,
    "",
    cederberg.email!.toUpperCase()
  );
  assert.equal(byEmail?.id, cederberg.id);

  const byName = findDuplicateLead(
    INITIAL_LEADS,
    "Cederberg Eco Retreats",
    ""
  );
  assert.equal(byName?.id, cederberg.id);

  const ignoredSelf = findDuplicateLead(
    INITIAL_LEADS,
    "Cederberg Eco Retreats",
    "",
    cederberg.id
  );
  assert.equal(ignoredSelf, undefined);
});

test("getNextQuoteNumber increments sequentially and handles revisions", () => {
  assert.equal(getNextQuoteNumber(INITIAL_QUOTES), "SP-1049");
  assert.equal(
    getNextQuoteNumber(INITIAL_QUOTES, INITIAL_QUOTES[0]),
    "SP-1048-R2"
  );
  assert.equal(
    getNextQuoteNumber(INITIAL_QUOTES, {
      ...INITIAL_QUOTES[0],
      quote_number: "SP-1048-R2",
    }),
    "SP-1048-R3"
  );
});

test("suggestProductSku creates non-colliding category codes", () => {
  assert.equal(
    suggestProductSku(INITIAL_PRODUCTS, "Linen", "Percale Sheet"),
    "LIN-509"
  );
  assert.equal(
    suggestProductSku(INITIAL_PRODUCTS, "Bedding", "Duvet Cover"),
    "BED-101"
  );
});

test("getTaskTitleSuggestions adapts to stage and date helpers offset cleanly", () => {
  const quotedLead = INITIAL_LEADS.find((l) => l.status === "quoted");
  const quotedSuggestions = getTaskTitleSuggestions(quotedLead);
  assert.ok(quotedSuggestions[0].includes("Confirm receipt"));

  const thu = new Date("2026-12-10T10:00:00Z");
  assert.equal(computeDateOffsetString(3, thu), "2026-12-13");
  assert.equal(getNextMondayString(thu), "2026-12-14");
});

test("filterSuggestions ranks prefix matches ahead of substring matches", () => {
  const items = ["Bath Towel", "Towel Warmer", "Hand Towel"];
  const res = filterSuggestions(items, "tow", (x) => x);
  assert.equal(res[0], "Towel Warmer");
  assert.equal(res.length, 3);
});
