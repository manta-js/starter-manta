import type { Entity } from "./mapping"
/** Recovery can only read the order from the same signed, already completed cart. */
export function completedGuestCartId(pending:unknown, cart:Entity):string|undefined {
  return typeof pending==="string" && /^[a-zA-Z0-9_-]{1,100}$/.test(pending) && cart.id===pending && typeof cart.completed_at==="string" && !!cart.completed_at ? pending : undefined
}
