// Explicit projections preserve every field consumed by the pilot UI.
// Do not add private contact/consent metadata to list queries without a reason.
export const QUEUE_COLUMNS = "id,lead_id,product_id,price,channel,reason,review_by,readiness,state,budget,closed_at";
export const EVENT_COLUMNS = "id,lead_id,kind,created_at,note,amount,actor";
