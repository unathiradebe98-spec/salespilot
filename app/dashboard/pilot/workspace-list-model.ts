// The dashboard only renders three and Performance only renders eight.
export const RANKING_SUMMARY_LIMIT = 8;
export const CUSTOMER_CARD_BATCH = 40;

// Keep the original search semantics over the complete loaded directory.
// Never apply the display window to duplicate checks or form pickers.
export function filterCustomers<T extends {business_name:string;phone:string|null}>(customers: readonly T[], input: string): T[] {
  const term = input.toLowerCase();
  return customers.filter(p => (p.business_name + " " + (p.phone || "")).toLowerCase().includes(term));
}

export function byId<T extends {id:string}>(rows:readonly T[]): Map<string,T> {
  return new Map(rows.map(row=>[row.id,row]));
}
