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
