"use client"
import {useDemo} from "@/lib/demo-store"
import {Notice} from "@/components/shared"
export function PurchaseNotice() {
  const demo = useDemo(),
    rules = demo.extensions.purchase
  if (!rules) return null
  const violations = rules.quantities.filter((q) => !q.allowed)
  return (
    <>
      {!rules.minimum.allowed && (
        <Notice title="Company order minimum">
          Merchandise {rules.minimum.merchandise_amount} {rules.minimum.currency_code.toUpperCase()}
          ; minimum {rules.minimum.minimum_amount}. Add {rules.minimum.missing_amount} before
          checkout. Tax, delivery and Company credit do not reduce this merchandise minimum.
        </Notice>
      )}
      {violations.map((q) => (
        <Notice key={q.variant_id??q.product_id} title="Variant lot">
          {demo.productById(q.product_id)?.name ?? q.product_id} · {demo.productById(q.product_id)?.variants?.find(variant=>variant.id===q.variant_id)?.size ?? "Variant unavailable"}: multiples of {q.quantity_multiple??q.minimum_quantity}; current quantity {q.quantity}.
        </Notice>
      ))}
    </>
  )
}
