import type {Request} from "@/features/server-context"
type Input=Record<string,unknown>
function identifier(value: unknown): string {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(value))
    throw new Error("Identifiant invalide")
  return value
}
export function workspaceRole(value:unknown):"admin"|"member" {
  if(value===undefined||value===null)return "admin"
  if(value==="admin"||value==="member")return value
  throw new Error("Unknown Company role")
}
function revision(value: unknown): number {
  if (!Number.isSafeInteger(value) || Number(value) < 1)
    throw new Error("Relisez la version de l’offre avant de poursuivre")
  return Number(value)
}
function message(value: unknown, required = false): string | undefined {
  if (value === undefined && !required) return undefined
  if (typeof value !== "string" || !value.trim() || value.trim().length > 4000)
    throw new Error("Le message doit contenir entre 1 et 4 000 caractères")
  return value.trim()
}
function page(input: Input) {
  return {
    limit: Math.min(100, Math.max(1, Number(input.limit) || 24)),
    offset: Math.max(0, Math.floor(Number(input.offset) || 0)),
  }
}
export function request(companyId:string,operation:string,input:Input):Request|undefined{
 identifier(companyId)
 const base = `/store/b2b`
 const negotiation=()=>`${base}/sales-proposals/${identifier(input.negotiationId)}`
 switch(operation){
    case "offerDelivery":
      return {path:`${base}/sales-proposals/${identifier(input.negotiationId)}/checkout-delivery`,method:"GET"}
    case "setOfferDelivery": {
      const address=input.shippingAddressId===undefined?undefined:identifier(input.shippingAddressId)
      const phone=input.shippingPhone
      if(phone!==undefined&&(!address||typeof phone!=="string"||!phone.trim()||phone.length>100))throw new Error("Choose an address and enter a delivery phone number")
      const option=input.shippingOptionId===undefined?undefined:identifier(input.shippingOptionId)
      const options=input.shippingOptionIds===undefined?undefined:input.shippingOptionIds
      if(options!==undefined&&(!Array.isArray(options)||!options.length||options.length>20||new Set(options).size!==options.length||option))throw new Error("Choose one native delivery method per shipment")
      const nativeOptions=options===undefined?undefined:(options as unknown[]).map(identifier)
      if(!address&&!option&&!nativeOptions)throw new Error("Choose a company address or delivery method")
      return {path:`${base}/sales-proposals/${identifier(input.negotiationId)}/checkout-delivery`,method:"POST",body:{revision:revision(input.revision),draft_version:revision(input.draftVersion),...(address?{shipping_address_id:address}:{}),...(phone?{shipping_phone:phone}:{}),...(option?{shipping_option_id:option}:{}),...(nativeOptions?{shipping_option_ids:nativeOptions}:{})}}
    }

    case "negotiations":
      return { path: `${base}/sales-proposals`, method: "GET", query: page(input) }
    case "negotiation":
      return { path: negotiation(), method: "GET" }
    case "acceptNegotiation":
    case "placeNegotiation":
      return {
        path: `${negotiation()}/${operation === "acceptNegotiation" ? "accept" : "confirm"}`,
        method: "POST",
        body: { revision: revision(input.revision), ...(operation==="acceptNegotiation"&&input.draftVersion!==undefined?{draft_version:revision(input.draftVersion)}:{}), ...(operation==="placeNegotiation"&&input.providerId!==undefined?{provider_id:identifier(input.providerId),...(input.providerId==="pp_stripe_stripe"&&input.stripeConfirmed===true?{stripe_confirmed:true}:{})}:{}) },
      }
    case "cancelNegotiation":
    case "rejectNegotiation": {
      const text = message(input.message)
      return {
        path: `${negotiation()}/${operation === "cancelNegotiation" ? "cancel" : "reject"}`,
        method: "POST",
        body: {
          revision: revision(input.revision),
          ...(text ? { message: text } : {}),
        },
      }
    }
    case "reviseNegotiation":
      return {
        path: `${negotiation()}/request-change`,
        method: "POST",
        body: {
          revision: revision(input.revision),
          message: message(input.message, true),
        },
      }
    case "negotiationMessages":
      return {path: `${negotiation()}/messages`, method: "GET", query: page(input)}
 default:return undefined
 }
}
