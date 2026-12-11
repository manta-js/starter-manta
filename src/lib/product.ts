import type { Product } from "./data"

export function selectedProductVariant(product: Product | undefined, selection: {variantId?: unknown; size?: unknown}) {
  const variants = product?.variants ?? []
  // An explicit ID is authoritative. Never substitute another variant after a stale or invalid ID.
  if (selection.variantId !== undefined) return variants.find(variant => variant.id === selection.variantId)
  const matches = variants.filter(variant => variant.size === selection.size)
  return matches.length === 1 ? matches[0] : undefined
}
