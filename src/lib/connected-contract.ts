import type {ExtensionState} from "./extensions"
import type { Address, CartLine, CommercialRecord, Mode, Order, Product } from "./data"
export type Company = { id: string; name: string; initials: string; buyerCapabilities?:string[]; role:"admin"|"member"; buyerId?:string;currencyCode?:string }
export type Customer = { id: string; firstName: string; lastName: string; email: string; phone?: string }
export type PublicConfig = { mode: Mode }
export type Snapshot = {
  extensions?:ExtensionState
  mode: Mode
  guestOrderRecovery: boolean
  admissionSettings: { registrationMode: "review" | "immediate" | "invitation_only"; invitationsEnabled: boolean }
  countries: { code: string; name: string }[]
  checkout: { reviewed: boolean; delivery?:{email:string;name:string;address:string;postal:string;city:string;country:string;phone:string}; reviewToken?: string; shippingOptions: {id:string; name:string; amount?:number}[]; selectedShippingOptionId?: string }
  recovery: { pending: boolean; carts: {id:string; date:string; itemCount:number; total:number}[]; loading: boolean }
  scope: string
  customer: Customer | null
  companies: Company[]
  products: Product[]
  orders: Order[]
  commercial: CommercialRecord[]
  billingAddress?: Record<"address_1"|"address_2"|"city"|"postal_code"|"province"|"country_code"|"phone", string>
  addresses: Record<string, Address>
  team: { id: string; customerId:string; role:"admin"|"member"; name: string; email: string; active: boolean }[]
  invitations: {id:string; email:string; role:"admin"|"member"; status:string; expiresAt:string; deliveryStatus:string}[]
  admissions: {id:string; companyId?:string; name:string; status:string; reason:string}[]
  cart: { id?: string; lines: CartLine[]; subtotal: number; discount?: number; tax: number; shipping: number; total: number }
  assistance: boolean
  quoteRequests: boolean
  salesProposals: boolean
}
