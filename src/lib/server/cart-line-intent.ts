/** One business intent survives an HTTP transport retry; native Medusa stores its result. */
export type CartIntentItem={variant_id:string;quantity:number}
const identifier=(value:unknown)=>{if(typeof value!=="string"||!/^[a-zA-Z0-9_-]{1,100}$/.test(value))throw new Error("Invalid cart update identifier");return value}
export function cartLineIntentId(value:unknown):string {
 if(typeof value!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value))throw new Error("Invalid cart update intent")
 return value.toLowerCase()
}
export function cartLineIntentRequest(cartId:string,items:readonly CartIntentItem[],intentId:unknown,companyId?:string):{path:string;method:"POST";body:Record<string,unknown>} {
 const id=identifier(cartId),intent=cartLineIntentId(intentId)
 if(!Array.isArray(items)||!items.length||items.length>100)throw new Error("Choose between 1 and 100 cart lines")
 const lines=items.map(line=>{if(!Number.isSafeInteger(line.quantity)||line.quantity<1||line.quantity>10000)throw new Error("Invalid cart line quantity");return {variant_id:identifier(line.variant_id),quantity:line.quantity}})
 const base=companyId===undefined?"/store":`/store/b2b/companies/${identifier(companyId)}`
 // A new route makes an older backend fail without stripping the intent and writing anyway.
 return {path:`${base}/carts/${id}/line-item-intents`,method:"POST",body:{intent_id:intent,items:lines}}
}
export function cartLineIntentStatus(response:unknown,intentId:string,cartId:string):"completed"|"pending" {
 if(!response||typeof response!=="object"||Array.isArray(response))throw new Error("Invalid cart update confirmation")
 const value=response as Record<string,unknown>
 if(value.intent_id!==cartLineIntentId(intentId))throw new Error("Invalid cart update confirmation")
 if(value.status==="pending")return "pending"
 const cart=value.cart as Record<string,unknown>|null|undefined
 if(value.status!=="completed"||!cart||typeof cart!=="object"||Array.isArray(cart)||cart.id!==identifier(cartId))throw new Error("Invalid cart update confirmation")
 return "completed"
}
