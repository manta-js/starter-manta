type Input=Record<string,unknown>
import type {PaymentMethod} from "../extensions"
export function paymentMethods(response: Input, authenticated: boolean): PaymentMethod[] {
  void authenticated
  return (
    Array.isArray(response.payment_providers) ? response.payment_providers : []
  ).flatMap<PaymentMethod>((p: { id?: unknown }) => {
    if (p.id === "pp_stripe_stripe" && /^pk_test_[a-zA-Z0-9]+$/.test(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY??""))
      return [{id:p.id,label:"Card · Stripe",kind:"stripe" as const}]
    if (p.id === "pp_system_default")
      return [
        { id: p.id, label: "System test payment · no card is charged", kind: "test" as const },
      ]
    return []
  })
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
