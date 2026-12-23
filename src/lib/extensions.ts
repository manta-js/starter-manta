import type {CartApprovalStatus} from "./approvals"
export type PaymentMethod = { id: string; label: string; kind: "bank" | "test" | "stripe" }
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
  order?: { status?: string }
  cart?: { completed_at?: string | null }
  bank_transfer?: {
    status?: string
    committed?: boolean
    accepted?: boolean
    preparation_allowed?: boolean
    review_reason?: string | null
    message: string
    instructions: string
    reference: string
    totals: { paid: number; remaining: number; currency_code: string }
    proof?: BankProof | null
  } | null
  proofs?: BankProof[]
  bank_transfer_settings?: { instructions: string; reference?: string; proof_required: boolean; enabled?: boolean }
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
  documents?: ExtensionFeature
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

/** Mirror the public Bank upload contract; the backend still checks resource access. */
export function bankProofUploadAllowed(view: {bank_transfer?: {committed?: boolean; proof?: {id: string} | null; status?: string} | null; order?: {status?: string}; cart?: {completed_at?: string | null}; bank_transfer_settings?: {enabled?: boolean}}, canInitiate: boolean): boolean {
  if (!canInitiate || view.bank_transfer_settings?.enabled === false || view.order?.status === "canceled" || view.cart?.completed_at) return false
  const state = view.bank_transfer
  return !(state?.committed && state.proof && state.status !== "rejected")
}
export function bankReviewLabel(status?: string): string {
  if (status === "pending") return "Submitted — awaiting review"
  if (status === "approved") return "Accepted"
  if (status === "rejected") return "Rejected"
  return status ? `Review status: ${status}` : "Awaiting submission"
}
