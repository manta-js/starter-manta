import type { PaymentMethod } from "../extensions"
type Input = Record<string, unknown>
const id = (value: unknown) => {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(value))
    throw new Error("Invalid extension resource identifier")
  return value
}
export function paymentMethods(response: Input, authenticated: boolean): PaymentMethod[] {
  return (
    Array.isArray(response.payment_providers) ? response.payment_providers : []
  ).flatMap<PaymentMethod>((p: { id?: unknown }) => {
    if (p.id === "pp_stripe_stripe" && /^pk_test_[a-zA-Z0-9]+$/.test(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY??""))
      return [{id:p.id,label:"Card · Stripe",kind:"stripe" as const}]
    if (p.id === "pp_system_default")
      return [
        { id: p.id, label: "System test payment · no card is charged", kind: "test" as const },
      ]
    if (authenticated && typeof p.id === "string" && p.id.startsWith("pp_bank-transfer_"))
      return [{ id: p.id, label: "Bank transfer", kind: "bank" as const }]
    return []
  })
}
export function extensionRequest(
  scope: string,
  operation: string,
  input: Input = {}
): {
  path: string
  method: "GET" | "POST" | "DELETE"
  body?: Input
  query?: Record<string, string | string[]>
} {
  const company = () => {
    if (scope === "personal") throw new Error("Choose a Company workspace")
    id(scope); return "/store/b2b"
  }
  const cart = () => id(input.cartId)
  switch (operation) {
    case "productRules": {
      if(!Array.isArray(input.variantIds)||!input.variantIds.length||input.variantIds.length>100)throw new Error("Choose between 1 and 100 variants")
      const ids=input.variantIds.map(id)
      if(new Set(ids).size!==ids.length)throw new Error("Duplicate variant selection")
      return {path:`${company()}/purchase-rules`,method:"GET",query:{variant_ids:ids}}
    }
    case "productRule":
      return {
        path: `${company()}/purchase-rules`,
        method: "GET",
        query: { product_id: id(input.productId) },
      }
    case "cartRules":
      return { path: `${company()}/carts/${cart()}/purchase-rules`, method: "GET" }
    case "creditAccounts":
      return { path: `${company()}/credit`, method: "GET" }
    case "creditCart":
      return { path: `${company()}/carts/${cart()}/credit`, method: "GET" }
    case "applyCredit":
      return {
        path: `${company()}/carts/${cart()}/credit`,
        method: "POST",
        body: input.amount === undefined ? {} : { amount: Number(input.amount) },
      }
    case "removeCredit":
      return { path: `${company()}/carts/${cart()}/credit`, method: "DELETE" }
    case "creditHistory": {
      const offset = input.offset === undefined ? 0 : Number(input.offset)
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1000000)
        throw new Error("Invalid credit history page")
      return {
        path: `${company()}/credit/${id(input.accountId)}/transactions`,
        method: "GET",
        query: { limit: "20", offset: String(offset) },
      }
    }
    case "bankCart":
      return { path: `/store/bank-transfers/carts/${cart()}`, method: "GET" }
    case "bankOrder":
      return { path: `/store/bank-transfers/orders/${id(input.orderId)}`, method: "GET" }
    case "bankSession":
      return {
        path: scope==="personal"?`/store/bank-transfers/carts/${cart()}/payment-session`:`${company()}/carts/${cart()}/payment-sessions`,
        method: "POST",
        body: { provider_id: id(input.providerId) },
      }
    case "uploadBankProof":
      return {
        path: `/store/bank-transfers/${input.orderId ? "orders" : "carts"}/${id(input.orderId ?? input.cartId)}/proof`,
        method: "POST",
        body: proofUpload(input),
      }
    default:
      throw new Error("Unsupported extension operation")
  }
}
export function proofUpload(input: Input) {
  const name = input.filename,
    encoded = input.content_base64
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 180 ||
    /[\x00-\x1f\x7f/\\]/.test(name)
  )
    throw new Error("Check the proof filename")
  if (
    typeof encoded !== "string" ||
    encoded.length > Math.ceil((5 * 1024 * 1024) / 3) * 4 ||
    !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)
  )
    throw new Error("Proof must be PDF, PNG or JPEG up to 5 MiB")
  const bytes = Buffer.from(encoded, "base64")
  if (!bytes.length || bytes.length > 5 * 1024 * 1024 || bytes.toString("base64") !== encoded)
    throw new Error("Invalid proof encoding or size")
  if (
    bytes.subarray(0, 5).toString() !== "%PDF-" &&
    !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
    !(bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
  )
    throw new Error("Proof must be PDF, PNG or JPEG")
  return { filename: name.trim(), content_base64: encoded }
}

/** Payment is needed only for a native positive remaining total. */
export function paymentChoice(providerId:unknown,total:unknown,available:PaymentMethod[]):PaymentMethod|null {
  const due=Number(total)
  if(!Number.isFinite(due)||due<0)throw new Error('The remaining payment amount is unavailable')
  if(due===0)return null
  const method=available.find(method=>method.id===providerId)
  if(!method)throw new Error('Choose a currently available payment method')
  return method
}
