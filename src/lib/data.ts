export type Mode = "b2c" | "mixed" | "b2b"
export type CompanyId = string
export type Scope = "personal" | CompanyId
export type AccountState = "ready" | "empty" | "loading" | "error" | "revoked"
export type CartLine = { thumbnail?: string; title?: string; productId: string; size: string; quantity: number; id?: string; variantId?: string; unitPrice?: number; total?: number }
export type Address = {
  name: string
  street: string
  postal: string
  city: string
  country: string
  id?: string
  phone?: string
}
export type ProductOption = { id: string; optionId: string; title: string; value: string }
export type ProductVariant = { quantityMultiple?: number; id: string; sku: string; size: string; price: number; options: ProductOption[]; image?: string }
export type Product = {
  id: string
  name: string
  collection: string
  category: string
  image: string
  color: string
  price: number
  tradePrice: number
  badge?: string
  handle?: string
  nativeId?: string
  description: string
  specifications: { label: string; value: string }[]
  material: string
  packaging: string
  care: string
  variants?: ProductVariant[]
}
export type Order = {
  id: string
  scope: Scope
  date: string
  status: string
  total: number
  lines: CartLine[]
  displayId?: string
  paymentStatus?: string; fulfillmentStatus?: string
}
export type CommercialMessage = { id: string; text: string; author_type: string; created_at?: string }
export type CommercialMessagePage = { messages: CommercialMessage[]; count: number; offset: number; limit: number }
export type CommercialRecord = {
  deliveryDeferred?: boolean
  acceptedTotal?:number
  displayId?: string
  id: string
  company: CompanyId
  title: string
  date: string
  status: "In review" | "Ready to accept" | "Accepted" | "Declined" | "Withdrawn" | "Expired" | "Cancelled"
  total: number
  kind: "quote" | "proposal"
  lines: CartLine[]
  message?: string
  revision?: number
  orderId?: string
  paymentStatus?: string
  allowedActions?: string[]
  draftOrderId?: string
  acceptance?: { id: string; revision: number; acceptedAt: string }
  placementActions?: string[]
  placement?: {state:string;resumeAvailable:boolean;finalizationAvailable:boolean;orderId?:string}
  messages?: { id: string; text: string; author_type: string; created_at?: string }[]
  history?: {
    action: string
    revision?: number
    created_at?: string
    message?: string
    snapshot?: { lines: CartLine[]; currency: string; total?: number; shipping?: number; tax?: number; discount?: number }
  }[]
  messagesEnabled?: boolean
  conversationActions?: string[]
  negotiationStatus?: string
  paymentOptions?: unknown[]
}
export const money = (value: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR" }).format(value)
export const date = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(
    new Date(value)
  )
export const stories = [
  {
    id: "collection-09",
    title: "A quieter kind of everyday.",
    label: "Collection 09",
    excerpt: "Room to move, substantial cotton and the pieces you come back to.",
    image: "manta-editorial.webp",
  },
  {
    id: "cotton-and-care",
    title: "Make your essentials last.",
    label: "Fabric and care",
    excerpt: "A few considered habits, from your first wash to the next season.",
    image: "manta-sweatshirt.webp",
  },
  {
    id: "workday-wardrobe",
    title: "The same collection. Your whole team.",
    label: "Manta for business",
    excerpt: "How a shared collection becomes a wardrobe that works for everyone.",
    image: "manta-tee-black.webp",
  },
]
