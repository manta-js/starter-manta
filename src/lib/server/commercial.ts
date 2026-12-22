export type Feature = {
  installed: boolean
  read: boolean
  canInitiate: boolean
}
export type Capabilities = {
  version: 1
  core: true
  mode: "mixed" | "b2b_only"
  purchaseRules?: Feature & {enabled?:boolean}
  companyCredit?: Feature & {enabled?:boolean}
  bankTransfer?: Feature & {enabled?:boolean;available?:boolean}
  lists?: Feature & {enabled?:boolean}
  approvals?: Feature & {enabled?:boolean}
  extensions?: Record<string,Feature & {enabled?:boolean; assistance?:boolean;messages?:boolean;changes?:boolean}>
  documents?: Feature

}
export function readCapabilities(value: unknown): Capabilities {
  if (!value || typeof value !== "object")
    throw new Error("Capacités indisponibles")
  const data = value as Capabilities
  if (
    data.version !== 1 ||
    data.core !== true ||
    !["mixed", "b2b_only"].includes(data.mode)
  )
    throw new Error("Version de capacités incompatible")
  if(data.extensions!==undefined&&(!data.extensions||typeof data.extensions!=="object"||Array.isArray(data.extensions)))throw new Error("Invalid extension capabilities")
  const registered=data.extensions??{}
  for (const feature of [...[data.purchaseRules,data.companyCredit,data.bankTransfer,data.documents,data.lists,data.approvals,...Object.values(registered)].filter(v=>v!==undefined) as Feature[]]) {
    if (
      !feature ||
      [feature.installed, feature.read, feature.canInitiate].some(
        (v) => typeof v !== "boolean",
      ) ||
      (!feature.installed && (feature.read || feature.canInitiate)) ||
      ("enabled" in feature && typeof feature.enabled !== "boolean") ||
      ("available" in feature && typeof feature.available !== "boolean")
    )
      throw new Error("Capacités commerciales incohérentes")
  }
  const offers=registered.sales_proposals
  if(offers && ["assistance","messages","changes"].some(key=>key in offers && typeof (offers as Record<string,unknown>)[key] !== "boolean"))throw new Error("Invalid sales proposal settings")
  return {...data,purchaseRules:data.purchaseRules??registered["purchase-rules"],companyCredit:data.companyCredit??registered["company-credit"],lists:data.lists??registered.lists,approvals:data.approvals??registered.approvals}
}
export type Negotiation = {
  id: string
  origin: "customer" | "merchant"
  revision: number
  status: string
  expired?: boolean
  order_id?: string
  expires_at?: string
  payment_options?: unknown[]
  draft_order?: {
    total?: number
    subtotal?: number
    shipping_total?: number
    tax_total?: number
    currency_code?: string
    items?: {
      id?: string
      title?: string
      product_title?: string
      variant_title?: string
      quantity: number
      unit_price?: number
      total?: number
    }[]
  }
  payment?: { order_id: string; status: string | null } | null
  messages?: {
    id: string
    text: string
    author_type: string
    created_at?: string
  }[]
  history?: { action: string; created_at?: string; message?: string }[]
}
export type CommercialResponse = {
  proposition?: Negotiation
  propositions?: Negotiation[]
  version?: number
  addresses?: {
    id: string
    label?: string
    address_1?: string
    kind?: string
    phone?: string
  }[]
}
