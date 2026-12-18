type RequestState = {state:string; readiness:string};

// A closed record is evidence, never permission to contact. Reconfirmation
// only opens a fresh permission form; the server still validates new consent.
export function requestActions(row: RequestState) {
  const open = row.state === 'Open';
  return {review:open && row.readiness === 'Ready',withdraw:open,renew:row.state === 'Reconfirm'};
}
export function wishlistRows<T extends RequestState>(rows:T[],filter:string) {
  return rows.filter(row=>row.state==='Open' && (filter==='Open'||row.readiness===filter));
}
export function historyRows<T extends RequestState>(rows:T[]) {
  return rows.filter(row=>row.state!=='Open');
}
