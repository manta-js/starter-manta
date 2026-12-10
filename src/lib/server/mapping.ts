import type { Address, CartLine, CommercialRecord, Order, Product } from "../data"
import type { Snapshot } from "../connected-contract"
export type Entity = Record<string, unknown>
export const object = (value: unknown): Entity => value && typeof value === "object" && !Array.isArray(value) ? value as Entity : {}
export const array = (value: unknown): Entity[] => Array.isArray(value) ? value.map(object) : []
export const text = (value: unknown): string => typeof value === "string" ? value : ""
export function amount(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("Medusa returned an unavailable price or total")
  return value
}
export function productImage(value: string, backend = process.env.MEDUSA_BACKEND_URL || process.env.MANTA_BACKEND_URL): string {
  const image = value.trim()
  if (!image) return ""
  try {
    const relative = image.startsWith("/") && !image.startsWith("//")
    const url = new URL(image, relative ? backend || "https://storefront.invalid" : undefined)
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return ""
    if (backend && url.origin === new URL(backend).origin && url.pathname.startsWith("/static/")) {
      return "/api/catalog-image?path=" + encodeURIComponent(url.pathname + url.search) + url.hash
    }
    return relative ? url.pathname + url.search + url.hash : url.href
  } catch { return "" }
}
export function mapProduct(p: Entity): Product {
  const variants = array(p.variants).map(v => ({id:text(v.id),size:text(array(v.options)[0]?.value) || text(v.title),price:amount(object(v.calculated_price).calculated_amount)}))
  if (!variants.length) throw new Error("Product has no contextual price")
  const thumbnail = text(p.thumbnail)
  const image = productImage(thumbnail)
  return {id:text(p.id),nativeId:text(p.id),handle:text(p.handle),name:text(p.title),collection:text(object(p.metadata).collection) || text(object(p.collection).title) || "Manta collection",category:text(object(p.metadata).category) || text(object(p.type).value) || "Essentials",image,color:text(object(p.metadata).color) || "",price:Math.min(...variants.map(v=>v.price)),tradePrice:Math.min(...variants.map(v=>v.price)),variants}
}
export function mapLines(value: unknown, products: Product[] = []): CartLine[] {
  return array(value).map(item => {
    const variant = object(item.variant)
    const product = products.find(p=>p.nativeId===item.product_id || p.variants?.some(v=>v.id===item.variant_id) || p.name===(item.product_title || item.title))
    return {id:text(item.id),productId:product?.id || text(item.product_id) || text(object(item.product).id),variantId:text(item.variant_id),size:text(variant.title) || text(item.variant_title),quantity:amount(item.quantity),unitPrice:amount(item.unit_price),total:amount(item.total)}
  })
}
export const emptyCart = (): Snapshot["cart"] => ({lines:[],subtotal:0,tax:0,shipping:0,total:0})
export function mapCart(cart: Entity, products: Product[] = []): Snapshot["cart"] {
  return {id:text(cart.id),lines:mapLines(cart.items,products),subtotal:amount(cart.subtotal),tax:amount(cart.tax_total),shipping:amount(cart.shipping_total),total:amount(cart.total)}
}
export function mapOrder(order: Entity, scope: string, products: Product[] = []): Order {
  return {id:text(order.id),scope,date:text(order.created_at),status:text(order.status),total:amount(order.total),lines:mapLines(order.items,products),displayId:String(order.display_id || order.id),paymentStatus:text(order.payment_status),fulfillmentStatus:text(order.fulfillment_status)}
}
export function mapAddress(address: Entity): Address {
  return {id:text(address.id),name:[text(address.first_name),text(address.last_name)].filter(Boolean).join(" ") || text(address.label) || text(address.company),street:text(address.address_1),postal:text(address.postal_code),city:text(address.city),country:text(address.country_code).toUpperCase(),phone:text(address.phone)}
}
export function mapNegotiation(record: Entity, company: string, products: Product[] = []): CommercialRecord {
  const draft = object(record.draft_order)
  const confirmed = ["confirmed","accepted"].includes(text(record.status))
  const declined = ["rejected","cancelled","expired","customer_rejected","merchant_rejected","withdrawn"].includes(text(record.status)) || record.expired === true
  const actionable = record.status === "published" && !declined && !record.order_id
  const messages = array(record.messages)
  return {id:text(record.id),company,title:text(record.title) || (record.origin === "merchant" ? "Sales proposal" : "Quote request"),date:text(record.created_at) || text(array(record.history)[0]?.created_at),status:confirmed ? "Accepted" : record.status==="withdrawn" ? "Withdrawn" : record.status==="cancelled" ? "Cancelled" : record.status==="expired" || record.expired===true ? "Expired" : declined ? "Declined" : actionable ? "Ready to accept" : "In review",total:amount(draft.total ?? 0),kind:record.origin === "merchant" ? "proposal" : "quote",lines:mapLines(draft.items,products),message:text(messages[messages.length-1]?.text),revision:Number(record.revision),orderId:text(record.order_id) || text(object(record.payment).order_id) || undefined,paymentStatus:text(object(record.payment).status),allowedActions:actionable ? (Array.isArray(record.payment_options) && record.payment_options.length ? ["decline"] : ["accept","decline"]) : [],paymentOptions:Array.isArray(record.payment_options) ? record.payment_options : []}
}

/** An explicit ID may only update an existing shipping address. */
export function shippingAddressTarget(entries:Entity[], id:unknown):Entity|undefined {
  return id ? entries.find(a=>a.id===id&&a.kind==="shipping") : entries.find(a=>a.kind==="shipping")
}
