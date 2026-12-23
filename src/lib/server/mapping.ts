import type {Address, CartLine, CommercialRecord, Order, Product} from "../data"
import type {Snapshot} from "../connected-contract"
export type Entity = Record<string, unknown>
export const object = (value: unknown): Entity => value && typeof value === "object" && !Array.isArray(value) ? value as Entity : {}
export const array = (value: unknown): Entity[] => Array.isArray(value) ? value.map(object) : []
export const text = (value: unknown): string => typeof value === "string" ? value : ""
export function amount(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("Medusa returned an unavailable price or total")
  return value
}
// URL.hostname already canonicalizes shorthand IPv4 and compresses IPv6.
function localMediaHost(hostname: string): boolean {
  const host = hostname.replace(/\.$/, "")
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return true
  if (host === "[::]" || host === "[::1]") return true
  if (/^\[(?:f[cd][a-f\d]{2}|fe[89ab][a-f\d]):/.test(host)) return true
  const mapped = /^\[::ffff:([a-f\d]+):[a-f\d]+\]$/.exec(host)
  if (!mapped && !/^\d+(?:\.\d+){3}$/.test(host)) return false
  const high = mapped ? parseInt(mapped[1], 16) : undefined
  const [a, b] = high === undefined ? host.split(".").map(Number) : [high >> 8, high & 255]
  return a === 0 || a === 127 || a === 10 || (a === 169 && b === 254)
    || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31)
}

export function productImage(value: string, backend = process.env.MEDUSA_BACKEND_URL): string {
  const image = value.trim()
  if (!image || image.includes("\\")) return ""
  try {
    const relative = image.startsWith("/") && !image.startsWith("//")
    const url = new URL(image, relative ? backend || "https://storefront.invalid" : undefined)
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return ""
    // Historical drafts may contain the seed server's host and port. Only
    // forward static paths, always through the configured backend.
    const local = localMediaHost(url.hostname)
    if (backend && (local || url.origin === new URL(backend).origin) && url.pathname.startsWith("/static/")) {
      return "/api/catalog-image?path=" + encodeURIComponent(url.pathname + url.search) + url.hash
    }
    if ((!relative && local) || url.pathname.startsWith("//")) return ""
    return relative ? url.pathname + url.search + url.hash : url.href
  } catch { return "" }
}
export function mapProduct(p: Entity): Product {
  const definitions = array(p.options)
  const variants = array(p.variants).map(v => {
    const options = array(v.options).map((option,index) => {
      const optionId = text(option.option_id) || text(object(option.option).id)
      return {id:text(option.id),optionId,title:text(object(option.option).title) || text(definitions.find(d => d.id===optionId)?.title) || `Option ${index+1}`,value:text(option.value)}
    }).toSorted((a,b) => {
      const position=(id:string)=>{const index=definitions.findIndex(d=>d.id===id);return index<0?definitions.length:index}
      return position(a.optionId)-position(b.optionId)
    })
    const image=productImage(text(object(v.metadata).image))
    return {id:text(v.id),sku:text(v.sku),size:options.length>1 ? options.map(o=>`${o.title}: ${o.value}`).join(" · ") : options[0]?.value || text(v.title) || text(v.sku) || text(v.id),price:amount(object(v.calculated_price).calculated_amount),options,...(image?{image}:{})}
  })
  if (!variants.length) throw new Error("Product has no contextual price")
  // Distinct native references can legitimately share the same visible options.
  const labels=variants.map(v=>v.size)
  for(const variant of variants)if(labels.filter(label=>label===variant.size).length>1)variant.size=`${variant.size} · ${variant.id}`
  const thumbnail = text(p.thumbnail)
  const image = productImage(thumbnail)
  const metadata=object(p.metadata),rawSpecifications=metadata.specifications ?? metadata.specs
  const specifications=Array.isArray(rawSpecifications) ? array(rawSpecifications).map(s=>({label:text(s.label),value:text(s.value)})).filter(s=>s.label&&s.value) : Object.entries(object(rawSpecifications)).filter(([,value])=>typeof value==="string"||typeof value==="number").map(([label,value])=>({label,value:String(value)}))
  return {id:text(p.id),nativeId:text(p.id),handle:text(p.handle),name:text(p.title),collection:text(metadata.collection) || text(object(p.collection).title) || "Manta collection",category:text(metadata.category) || text(object(p.type).value) || "Essentials",image,color:text(metadata.color),description:text(p.description),specifications,material:text(metadata.material),packaging:text(metadata.packaging),care:text(metadata.care),price:Math.min(...variants.map(v=>v.price)),tradePrice:Math.min(...variants.map(v=>v.price)),variants}
}
export function mapLines(value: unknown, products: Product[] = []): CartLine[] {
  return array(value).map(item => {
    const variant = object(item.variant)
    const variantId=text(item.variant_id) || text(variant.id)
    const productId=text(item.product_id) || text(object(item.product).id)
    const product = products.find(p=>p.id===productId || p.nativeId===productId) || products.find(p=>p.variants?.some(v=>v.id===variantId))
    const knownVariant=product?.variants?.find(v=>v.id===variantId)
    const thumbnail=productImage(text(item.thumbnail)),title=text(item.product_title)||text(item.title)
    return {...(thumbnail?{thumbnail}:{}),...(title?{title}:{}),id:text(item.id),productId:product?.id || productId,variantId,size:knownVariant?.size || text(variant.title) || text(item.variant_title),quantity:amount(item.quantity),unitPrice:amount(item.unit_price),total:amount(item.total)}
  })
}
export const emptyCart = (): Snapshot["cart"] => ({lines:[],subtotal:0,tax:0,shipping:0,total:0})
export function mapCart(cart: Entity, products: Product[] = []): Snapshot["cart"] {
  return {id:text(cart.id),lines:mapLines(cart.items,products),...(typeof cart.discount_total==="number"&&cart.discount_total>0?{discount:amount(cart.discount_subtotal??cart.discount_total)}:{}),subtotal:amount(cart.item_subtotal ?? (amount(cart.subtotal) - amount(cart.shipping_subtotal ?? cart.shipping_total))),tax:amount(cart.tax_total),shipping:amount(cart.shipping_subtotal ?? cart.shipping_total),total:amount(cart.total)}
}
export function mapOrder(order: Entity, scope: string, products: Product[] = []): Order {
  return {id:text(order.id),scope,date:text(order.created_at),status:text(order.status),total:amount(order.total),lines:mapLines(order.items,products),displayId:String(order.display_id || order.id),paymentStatus:text(order.payment_status),fulfillmentStatus:text(order.fulfillment_status)}
}
export function mapAddress(address: Entity): Address {
  return {id:text(address.id),name:[text(address.first_name),text(address.last_name)].filter(Boolean).join(" ") || text(address.label) || text(address.company),street:text(address.address_1),postal:text(address.postal_code),city:text(address.city),country:text(address.country_code).toUpperCase(),phone:text(address.phone)}
}
// A legacy transfer can contain quantities alone. A missing historical price
// must never be replaced with a current catalogue price.
function proposalSnapshot(value: unknown, products: Product[]) {
  const snapshot = object(value)
  const items = array(snapshot.items)
  if (!items.length) return undefined
  const numeric = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? v : undefined
  const lines = items.map(item => {
    const [line] = mapLines([{...item, unit_price:0, total:0}], products)
    return {
      ...line,
      size: text(item.variant_title) || text(object(item.variant).title) || line.size,
      unitPrice: numeric(item.unit_price),
      total: numeric(item.total),
    }
  })
  return {
    lines, currency: text(snapshot.currency_code), total: numeric(snapshot.total),
    shipping: numeric(snapshot.shipping_total), tax: numeric(snapshot.tax_total),
    discount: numeric(snapshot.discount_total),
  }
}

export function mapNegotiation(record: Entity, company: string, products: Product[] = []): CommercialRecord {
  const draft = object(record.draft_order)
  const reference = record.display_id ?? draft.display_id
  const displayId = typeof reference === "number" && Number.isSafeInteger(reference) && reference > 0 ? String(reference) : typeof reference === "string" && /^[1-9]\d*$/.test(reference) ? reference : undefined
  const confirmed = ["confirmed","accepted"].includes(text(record.status))
  const declined = ["rejected","cancelled","expired","customer_rejected","merchant_rejected","withdrawn"].includes(text(record.status)) || record.expired === true
  const actionable = record.status === "published" && !declined && !record.order_id
  const draftOrderId = text(record.draft_order_id) || text(draft.id) || undefined
  const rawPlacement=object(record.placement)
  let placement:CommercialRecord["placement"]
  if(record.placement!==undefined&&record.placement!==null){
    if(typeof rawPlacement.state!=="string"||typeof rawPlacement.resume_available!=="boolean"||typeof rawPlacement.finalization_available!=="boolean")throw new Error("Native placement information is unavailable")
    if(rawPlacement.finalization_available&&(!rawPlacement.resume_available||!["converting","converted","committed","reconciliation_required"].includes(rawPlacement.state)||!draftOrderId||rawPlacement.order_id!==draftOrderId))throw new Error("Order finalization does not match this native Draft")
    if(rawPlacement.order_id!==undefined&&rawPlacement.order_id!==draftOrderId)throw new Error("Placement refers to another native Order")
    placement={state:rawPlacement.state,resumeAvailable:rawPlacement.resume_available,finalizationAvailable:rawPlacement.finalization_available,...(typeof rawPlacement.order_id==="string"?{orderId:rawPlacement.order_id}:{})}
  }
  const accepted = object(record.commercial_acceptance)
  const matchedAcceptance = !!text(accepted.id) && accepted.revision === record.revision && accepted.company_id === company && accepted.proposition_id === record.id && !!draftOrderId && accepted.draft_order_id === draftOrderId
  const commercialAccepted = (actionable||placement?.finalizationAvailable===true) && matchedAcceptance
  const acceptedTotal = object(accepted.snapshot).total
  const actions = object(record.allowed_actions)
  const hasServerActions = record.allowed_actions !== null && typeof record.allowed_actions === "object" && !Array.isArray(record.allowed_actions)
  const placementActions = commercialAccepted ? ["place", "request_approval", "resume_placement"].filter(action => actions[action] === true) : []

  const messages = array(record.messages)
  const history = array(record.history)
    .filter(h => !["created","editing","revised"].includes(text(h.action)))
    .map(h => {
      const snapshot = h.action==="transferred" || h.action==="published" ? proposalSnapshot(h.snapshot, products) : undefined
      return {
        action:text(h.action),
        ...(Number.isSafeInteger(h.revision) ? {revision:Number(h.revision)} : {}),
        ...(h.created_at ? {created_at:text(h.created_at)} : {}),
        ...(h.message ? {message:text(h.message)} : {}),
        ...(snapshot ? {snapshot} : {}),
      }
    })
  const conversationActions: string[] = []
  if (actionable && !commercialAccepted) conversationActions.push("reviseNegotiation")
  if (["draft", "requested", "published", "changes_requested"].includes(text(record.status)) && !record.expired && !record.order_id && !commercialAccepted) conversationActions.push("cancelNegotiation")
  return {...((commercialAccepted||confirmed)&&matchedAcceptance&&typeof acceptedTotal==="number"?{acceptedTotal:amount(acceptedTotal)}:{}),deliveryDeferred:record.delivery_deferred===true,negotiationStatus:text(record.status),messages: messages.map(m => ({id:text(m.id),text:text(m.text),author_type:text(m.author_type),...(m.created_at ? {created_at:text(m.created_at)} : {})})), history, conversationActions, id:text(record.id),...(displayId?{displayId}:{}),company,title:text(record.title) || (record.intent==="assistance" ? "Assistance request" : record.origin === "merchant" ? "Sales proposal" : "Quote request"),date:history[0]?.created_at || text(record.created_at),draftOrderId,placement,placementActions,...(commercialAccepted ? {acceptance:{id:text(accepted.id),revision:Number(accepted.revision),acceptedAt:text(accepted.accepted_at)}} : {}),status:confirmed || commercialAccepted ? "Accepted" : record.status==="withdrawn" ? "Withdrawn" : record.status==="cancelled" ? "Cancelled" : record.status==="expired" || record.expired===true ? "Expired" : declined ? "Declined" : actionable ? "Ready to accept" : "In review",total:amount(draft.total ?? 0),kind:record.origin === "merchant" ? "proposal" : "quote",lines:mapLines(draft.items,products),message:text(messages[messages.length-1]?.text),revision:Number(record.revision),orderId:text(record.order_id) || text(object(record.payment).order_id) || undefined,paymentStatus:text(object(record.payment).status),allowedActions:actionable && !commercialAccepted ? (hasServerActions ? (actions.accept === true ? ["accept","decline"] : ["decline"]) : (Array.isArray(record.payment_options) && record.payment_options.length ? ["decline"] : ["accept","decline"])) : [],paymentOptions:Array.isArray(record.payment_options) ? record.payment_options : []}
}

/** An explicit ID may only update an existing shipping address. */
export function shippingAddressTarget(entries:Entity[], id:unknown):Entity|undefined {
  return id ? entries.find(a=>a.id===id&&a.kind==="shipping") : entries.find(a=>a.kind==="shipping")
}
