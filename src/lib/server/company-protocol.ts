/** Explicit Company routes: the client never supplies an upstream URL. */
export type Company = { id: string; name: string; currency_code: string; buyer_id?:string; buyer_role?:"admin"|"member" }
export type CompanyPage = { companies: Company[]; count: number }
type Input = Record<string, unknown>
type Request = {
  path: string
  method: "GET" | "POST" | "DELETE"
  body?: Input
  query?: Record<string, string | number | string[]>
}

export function parseCommerceMode(
  value: string | undefined,
  defaultMode: "mixed" | "b2b_only" = "mixed",
) {
  const mode = value === undefined || value === "" ? defaultMode : value
  if (mode !== "mixed" && mode !== "b2b_only")
    throw new Error("COMMERCE_MODE doit être mixed ou b2b_only")
  return mode
}
export function commercePathAllowed(input: string, mode: string | undefined) {
  if (parseCommerceMode(mode) !== "b2b_only") return true
  const pathname = new URL(input, "http://storefront.invalid").pathname
  if (pathname.startsWith("/auth/")) return true
  if (pathname === "/store/starter/capabilities" || pathname === "/store/payment-providers" || pathname === "/store/bank-transfer-settings") return true
  if (/^\/store\/bank-transfers\/(?:carts|orders)\/[a-zA-Z0-9_-]+(?:\/proof(?:\/[a-zA-Z0-9_-]+\/download)?)?$/.test(pathname) || /^\/store\/bank-transfers\/carts\/[a-zA-Z0-9_-]+\/payment-session$/.test(pathname)) return true
  return /^\/store\/(?:b2b(?:\/|$)|regions(?:\/|$)|locales(?:\/|$)|customers(?:\/me)?$)/.test(
    pathname,
  )
}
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
function quantity(value: unknown): number {
  if (!Number.isInteger(value) || Number(value) < 1 || Number(value) > 10000)
    throw new Error("La quantité doit être comprise entre 1 et 10 000")
  return Number(value)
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
export function companyRequest(
  companyId: string,
  operation: string,
  input: Input,
): Request {
  identifier(companyId)
  const base = `/store/b2b`
  const cart = () => `${base}/carts/${identifier(input.cartId)}`
  const negotiation = () => `${base}/sales-proposals/${identifier(input.negotiationId)}`
  switch (operation) {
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


    case "capabilities":
      return { path: "/store/b2b/starter-capabilities", method: "GET" }
    case "negotiations":
      return { path: `${base}/sales-proposals`, method: "GET", query: page(input) }
    case "negotiation":
      return { path: negotiation(), method: "GET" }
    case "requestQuote": {
      const text = message(input.message)
      return {
        path: `${base}/sales-proposals`,
        method: "POST",
        body: {
          cart_id: identifier(input.cartId),
          ...(text ? { message: text } : {}),
        },
      }
    }
    case "acceptNegotiation":
    case "placeNegotiation":
      return {
        path: `${negotiation()}/${operation === "acceptNegotiation" ? "accept" : "confirm"}`,
        method: "POST",
        body: { revision: revision(input.revision), ...(operation==="acceptNegotiation"&&input.draftVersion!==undefined?{draft_version:revision(input.draftVersion)}:{}), ...(operation==="placeNegotiation"&&input.providerId!==undefined?{provider_id:identifier(input.providerId)}:{}) },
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
    case "members":
    case "invitations":
      return { path: `${base}/${operation}`, method: "GET", query: page(input) }
    case "updateCompany": {
      const {name,billing_address}=input
      const fields=["address_1","address_2","city","postal_code","province","country_code","phone"]
      if(!Object.keys(input).length||Object.keys(input).some(k=>k!=="name"&&k!=="billing_address")
        ||(name!==undefined&&(typeof name!=="string"||!name.trim()||name.trim().length>200))
        ||(billing_address!==undefined&&(!billing_address||typeof billing_address!=="object"||Array.isArray(billing_address)
          ||!Object.keys(billing_address).length||Object.entries(billing_address).some(([k,v])=>!fields.includes(k)
            ||(v===null?!["address_2","province","phone"].includes(k):typeof v!=="string"||!v.trim()))))){
        throw new Error("Check the company name and billing address")
      }
      return {path:base+"/company",method:"POST",body:{...(name!==undefined?{name}:{}),...(billing_address?{billing_address}:{})}}
    }
    case "billingAddress":
      return {path:base+"/addresses",method:"GET",query:{kind:"billing",limit:1}}
    case "setMemberRole":
      if(input.role!=="admin"&&input.role!=="member")throw new Error("Choose a Company role")
      return {path:`${base}/buyers/${identifier(input.customerId)}/role`,method:"POST",body:{role:input.role}}
    case "inviteMember": {
      if (input.role !== undefined) throw new Error("Only an email address is needed to invite a colleague")
      if (typeof input.email !== "string" || input.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) throw new Error("Check the invited email address")
      return {path: `${base}/invitations`, method: "POST", body: {email: input.email.trim()}}
    }
    case "retryInvitation":
    case "revokeInvitation":
      return {path: `${base}/invitations/${identifier(input.invitationId)}/${operation === "retryInvitation" ? "retry" : "revoke"}`, method: "POST", body: {}}
    case "company":
      return { path: `${base}/company`, method: "GET" }
    case "search":
      return {path:`${base}/search`,method:"GET",query:{...page(input),region_id:identifier(input.region_id),sales_channel_id:identifier(input.sales_channel_id),q:String(input.q)}}
    case "catalog":
      return {
        path: `${base}/products`,
        method: "GET",
        query: {
          ...page(input),
          region_id: identifier(input.region_id),
          ...(input.ids ? {id:(input.ids as unknown[]).map(identifier)} : {}),
          ...(input.sales_channel_id
            ? { sales_channel_id: identifier(input.sales_channel_id) }
            : {}),
          fields:
            "id,title,description,handle,thumbnail,metadata,*variants,*variants.calculated_price,*variants.options,*options,*images",
        },
      }
    case "carts":
      return {
        path: `${base}/carts`,
        method: "GET",
        query: { ...page(input), completed: "false" },
      }
    case "cart":
      return {
        path: cart(),
        method: "GET",
        query: {
          fields:
            "id,updated_at,*items,*items.variant,*items.product,*shipping_address,*billing_address,*shipping_methods,*payment_collection.payment_sessions,*credit_lines,*region,*promotions,+total,+subtotal,+item_subtotal,+shipping_subtotal,+shipping_total,+tax_total",
        },
      }
    case "createCart":
      return {
        path: `${base}/carts`,
        method: "POST",
        body: {
          region_id: identifier(input.region_id),
          sales_channel_id: identifier(input.sales_channel_id),
          ...(input.email ? { email: input.email } : {}),
        },
      }
    case "updateCart":
      return {
        path: cart(),
        method: "POST",
        body: {
          ...(input.email ? { email: input.email } : {}),
          ...(input.address_id
            ? { address_id: identifier(input.address_id) }
            : {}),
          ...(input.shipping_address
            ? { shipping_address: input.shipping_address }
            : {}),
        },
      }
    case "addLines":
      if(!Array.isArray(input.items)||!input.items.length||input.items.length>100)throw new Error("Choose cart lines")
      return {path:`${cart()}/line-items`,method:"POST",body:{items:input.items.map(value=>{const line=value as Input;return {variant_id:identifier(line.variant_id),quantity:quantity(line.quantity)}})}}
    case "addLine":
      return {
        path: `${cart()}/line-items`,
        method: "POST",
        body: {
          variant_id: identifier(input.variant_id),
          quantity: quantity(input.quantity),
        },
      }
    case "updateLine":
      return {
        path: `${cart()}/line-items/${identifier(input.lineId)}`,
        method: "POST",
        body: { quantity: quantity(input.quantity) },
      }
    case "removeLine":
      return {
        path: `${cart()}/line-items/${identifier(input.lineId)}`,
        method: "DELETE",
      }
    case "promotions":
      return {
        path: `${cart()}/promotions`,
        method: "POST",
        body: { promo_codes: input.promo_codes, action: "replace" },
      }
    case "shipping":
      return { path: `${cart()}/shipping-options`, method: "GET" }
    case "setShipping":
      return {
        path: `${cart()}/shipping-methods`,
        method: "POST",
        body: { option_id: identifier(input.option_id) },
      }
    case "taxes":
      return { path: `${cart()}/taxes`, method: "POST", body: {} }
    case "payment":
      return {
        path: `${cart()}/payment-sessions`,
        method: "POST",
        body: {
          provider_id: identifier(input.provider_id),
          ...(input.expectedCartUpdatedAt?{expected_cart_updated_at:String(input.expectedCartUpdatedAt)}:{}),
          ...(input.data ? { data: input.data } : {}),
        },
      }
    case "complete":
      return { path: `${cart()}/complete`, method: "POST", body: {} }
    case "orders":
      return {
        path: `${base}/orders`,
        method: "GET",
        query: { ...page(input), fields: "*items,*items.variant,+total,+payment_status,+fulfillment_status" },
      }
    case "order":
      return {
        path: `${base}/orders/${identifier(input.orderId)}`,
        method: "GET",
        query: {fields:"*items,*items.variant,+total,+payment_status,+fulfillment_status"},
      }
    case "addresses":
      return {
        path: `${base}/addresses`,
        method: "GET",
        query: { ...page(input) },
      }
    case "createAddress":
      return {
        path: `${base}/addresses`,
        method: "POST",
        body: input.address as Input,
      }
    case "updateAddress":
      return {
        path: `${base}/addresses/${identifier(input.addressId)}`,
        method: "POST",
        body: input.address as Input,
      }
    case "deleteAddress":
      return {
        path: `${base}/addresses/${identifier(input.addressId)}`,
        method: "DELETE",
      }
    default:
      throw new Error("Opération professionnelle non disponible")
  }
}
export async function listCompanyPages(
  fetchPage: (offset: number, limit: number) => Promise<CompanyPage>,
  size = 100,
) {
  const result: Company[] = []
  for (let offset = 0; ; offset += size) {
    const response = await fetchPage(offset, size)
    result.push(...response.companies)
    if (offset + response.companies.length >= response.count) return result
    if (!response.companies.length)
      throw new Error("Impossible de charger toutes les entreprises")
  }
}

/** Read every company record; reject partial pages instead of silently hiding buyers. */
export async function listCompanyResourcePages<T>(fetchPage: (offset:number, limit:number)=>Promise<{rows:T[];count:number}>, size=100):Promise<T[]> {
  const rows:T[]=[]
  for(let offset=0;;offset+=size) {
    const response=await fetchPage(offset,size)
    if(!Number.isSafeInteger(response.count)||response.count<0) throw new Error("Incomplete company records")
    rows.push(...response.rows)
    if(offset+response.rows.length>=response.count)return rows
    if(!response.rows.length)throw new Error("Incomplete company records")
  }
}
