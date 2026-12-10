import type { Mode, Scope } from "./data"
export function canShop(mode: Mode, scope: Scope): boolean {
  return scope === "personal" ? mode !== "b2b" : mode !== "b2c"
}
export function canRequestQuote(scope: Scope, installed: boolean, initiate: boolean): boolean {
  return scope !== "personal" && installed && initiate
}

/** The native B2C deployment has no Core; connected company deployments follow its stored policy. */
export function effectiveCommerceMode(deployment:Mode, backendMode?:string):Mode {
  if(deployment === "b2c")return "b2c"
  if(backendMode === "mixed")return "mixed"
  if(backendMode === "b2b_only")return "b2b"
  throw new Error("Core commerce mode is unavailable")
}

/** Pausing issuance must not prevent a buyer from removing a pending grant. */
export function invitationActionAllowed(action:string,enabled:boolean):boolean {
  return action === "revokeInvitation" || enabled
}
