export type CartIntentItem={variant_id:string;quantity:number}
export function cartLineIntentId(value:unknown):string {void value;throw new Error("Cart intent protocol is not implemented")}
export function cartLineIntentRequest(cartId:string,items:readonly CartIntentItem[],intentId:unknown,companyId?:string):{path:string;method:"POST";body:Record<string,unknown>} {void cartId;void items;void intentId;void companyId;throw new Error("Cart intent protocol is not implemented")}
export function cartLineIntentStatus(response:unknown,intentId:string,cartId:string):"completed"|"pending" {void response;void intentId;void cartId;throw new Error("Cart intent protocol is not implemented")}
