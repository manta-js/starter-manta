import type { Product } from "../data"
import { array, text, type Entity } from "./mapping.ts"

/** Resolve current per-variant lots for native catalogue and indexed-search hydration alike. */
export async function applyVariantQuantityRules(products: Product[], load: (variantIds: string[]) => Promise<Entity>) {
  const variants = products.flatMap(product => (product.variants ?? []).map(variant => ({ product, variant })))
  const resolved = new Map<string, number>()
  for (let offset = 0; offset < variants.length; offset += 100) {
    const requested = new Map(variants.slice(offset, offset + 100).map(item => [item.variant.id, item.product.id]))
    const rules = array((await load([...requested.keys()])).variants)
    if (rules.length !== requested.size) throw new Error("Incomplete variant quantity rules")
    for (const rule of rules) {
      const variantId = text(rule.variant_id), multiple = Number(rule.quantity_multiple)
      if (!requested.has(variantId) || requested.get(variantId) !== rule.product_id || resolved.has(variantId) || !Number.isSafeInteger(multiple) || multiple < 1) throw new Error("Invalid variant quantity rules")
      resolved.set(variantId, multiple)
    }
  }
  // Publish guidance only once every batch has passed validation.
  for (const { variant } of variants) variant.quantityMultiple = resolved.get(variant.id)!
}
