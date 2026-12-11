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

/** Quantity rules apply to the resulting product across all native variants. */
export function productQuantityState(productId:string,rule:number|undefined,lines:readonly {productId:string;quantity:number}[],requested:number){
  const minimum=rule??1
  const already=lines.filter(line=>line.productId===productId).reduce((sum,line)=>sum+line.quantity,0)
  return {minimum,already,initialQuantity:Math.max(1,minimum-already),canAdd:Number.isSafeInteger(requested)&&requested>0&&already+requested>=minimum}
}
