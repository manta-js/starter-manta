import { createHash } from "node:crypto"
const object = (value:unknown): Record<string,unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string,unknown> : {}
const array = (value:unknown) => Array.isArray(value) ? value.map(object) : []
import type { Entity } from "./mapping"
/** Bind the approval to native commerce facts, never a browser total. */
export function checkoutFingerprint(cart: Entity): string {
  const canonical = (value: unknown): unknown => Array.isArray(value) ? value.map(canonical) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)])) : value
  const facts = {payment_sessions:array(object(cart.payment_collection).payment_sessions).map(s=>({id:s.id,provider_id:s.provider_id,status:s.status,amount:s.amount,currency_code:s.currency_code})),credit_line_total:cart.credit_line_total,credit_lines:array(cart.credit_lines).map(c=>({id:c.id,amount:c.amount,reference:c.reference,reference_id:c.reference_id})),id:cart.id,email:cart.email,currency_code:cart.currency_code,items:array(cart.items).map(i=>({id:i.id,variant_id:i.variant_id,quantity:i.quantity,unit_price:i.unit_price,total:i.total,subtotal:i.subtotal,tax_total:i.tax_total})),shipping_address:object(cart.shipping_address),billing_address:object(cart.billing_address),shipping_methods:array(cart.shipping_methods).map(m=>({id:m.id,shipping_option_id:m.shipping_option_id,amount:m.amount,total:m.total,tax_total:m.tax_total})),subtotal:cart.subtotal,total:cart.total,tax_total:cart.tax_total,shipping_total:cart.shipping_total,discount_total:cart.discount_total}
  return createHash("sha256").update(JSON.stringify(canonical(facts))).digest("hex")
}

/** Review delivery separately from payment choice; values remain server-signed. */
export function checkoutDeliveryFingerprint(input:Record<string,unknown>,defaultShippingOptionId?:string):string {
 const fields=["email","name","address","postal","city","country","phone"]
 const values=Object.fromEntries(fields.map(key=>{const value=input[key];if(value!==undefined&&typeof value!=="string")throw new Error("Invalid delivery field");return[key,(value as string|undefined)?.trim()||""]}))
 const selected=input.shippingOptionId??defaultShippingOptionId??""
 if(typeof selected!=="string")throw new Error("Invalid shipping option")
 return createHash("sha256").update(JSON.stringify({...values,shippingOptionId:selected})).digest("hex")
}
export function canReuseCheckoutReview(stored:Record<string,unknown>|undefined,cart:Entity,input:Record<string,unknown>):boolean {
 if(!stored||typeof stored.deliveryFingerprint!=="string")return false
 if(stored.fingerprint!==checkoutFingerprint(cart)&&stored.commercialFingerprint!==checkoutCommercialFingerprint(cart))return false
 try{return stored.deliveryFingerprint===checkoutDeliveryFingerprint(input,typeof stored.selectedShippingOptionId==="string"?stored.selectedShippingOptionId:undefined)}catch{return false}
}

/** Provider-session progress does not change delivery or the consented purchase. */
export function checkoutCommercialFingerprint(cart:Entity):string {return checkoutFingerprint({...cart,payment_collection:undefined})}

/** Recover review consent from the immutable native purchase, not from client totals. */
export function restoreFrozenCheckoutReview(cart:Entity,input:Record<string,unknown>,frozen:boolean):{options:{id:string;name:string;amount?:number}[];selected:string}|undefined{
 if(!frozen)return
 const address=object(cart.shipping_address),methods=array(cart.shipping_methods)
 if(methods.length!==1)return
 const method=methods[0],selected=method.shipping_option_id
 if(typeof selected!=="string"||!selected||typeof cart.email!=="string"||!cart.email.trim())return
 for(const key of ["first_name","address_1","postal_code","city","country_code"])if(typeof address[key]!=="string"||!(address[key] as string).trim())return
 const delivery={email:cart.email,name:[address.first_name,address.last_name].filter(value=>typeof value==="string"&&value.trim()).map(value=>(value as string).trim()).join(" "),address:address.address_1,postal:address.postal_code,city:address.city,country:address.country_code,phone:typeof address.phone==="string"?address.phone:"",shippingOptionId:selected}
 try{if(checkoutDeliveryFingerprint(delivery)!==checkoutDeliveryFingerprint(input,selected))return}catch{return}
 const amount=typeof method.amount==="number"&&Number.isFinite(method.amount)?method.amount:undefined
 return{options:[{id:selected,name:typeof method.name==="string"&&method.name?method.name:"Selected delivery",...(amount===undefined?{}:{amount})}],selected}
}

// A Stripe webhook can update status during the browser challenge. Preserve
// the reviewed session identity, provider, amount and every commercial term.
export function stripeFingerprint(cart:Entity):string {
 const sessions=array(object(cart.payment_collection).payment_sessions)
 return checkoutFingerprint({...cart,payment_collection:{payment_sessions:sessions.map(session=>
   session.provider_id==="pp_stripe_stripe"?{...session,status:undefined}:session
 )}})
}
