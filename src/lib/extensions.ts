import type {CartApprovalStatus} from "./approvals"
export type PaymentMethod = { id: string; label: string; kind: "bank" | "test" }
export type ExtensionFeature = {
  installed: boolean
  read: boolean
  canInitiate: boolean
  enabled?: boolean
  available?: boolean
}
export type BankProof = {
  id: string
  filename: string
  mime_type: string
  size: number
  created_at: string
}
export type BankView = {
  bank_transfer?: {
    message: string
    instructions: string
    reference: string
    totals: { paid: number; remaining: number; currency_code: string }
    proof?: BankProof | null
  } | null
  proofs?: BankProof[]
  bank_transfer_settings?: { instructions: string; reference?: string; proof_required: boolean }
}
export type CreditView = {
  enabled?: boolean
  historyAvailable?: boolean
  accounts: { id: string; currency_code: string; available: number; reserved: number }[]
  cart?: {
    account_id: string
    available: number
    applicable: number
    applied: number
    remaining_due: number
    merchandise_base: number
    currency_code: string
  } | null
  transactions?: {
    id: string
    type?: string
    amount: number
    created_at?: string
    reason?: string
  }[]
}
export type PurchaseView = {
  minimum: {
    enabled: boolean
    allowed: boolean
    minimum_amount: string
    merchandise_amount: string
    missing_amount: string
    currency_code: string
  }
  quantities: { product_id: string; variant_id?: string; quantity: number; quantity_multiple?: number; minimum_quantity?: number; allowed: boolean }[]
}
export type ExtensionState = {
  approvalCart?: CartApprovalStatus
  approvalError?:string
  listSettings?: {enabled:boolean;personal_enabled:boolean;company_enabled:boolean;templates_enabled:boolean}
  productRuleError?: string
  paymentPrepared?: boolean
  lists?: ExtensionFeature
  approvals?: ExtensionFeature
  purchaseRules?: ExtensionFeature
  companyCredit?: ExtensionFeature
  bankTransfer?: ExtensionFeature
  paymentMethods: PaymentMethod[]
  selectedProviderId?: string
  bank?: BankView
  credit?: CreditView
  purchase?: PurchaseView
}

/** Optional rules never block personal/Core-only checkout; explicit refusals do. */
export function purchaseCheckoutAllowed(purchase?: PurchaseView): boolean {
  return purchase?.minimum.allowed !== false && !(purchase?.quantities.some(rule => !rule.allowed) ?? false)
}
