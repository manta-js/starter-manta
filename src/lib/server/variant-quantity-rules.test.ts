import { test } from "node:test"
import assert from "node:assert/strict"
import { mapProduct } from "./mapping.ts"
import { applyVariantQuantityRules } from "./variant-quantity-rules.ts"

const product = (id: string, variants = 1) => mapProduct({id, title: id, variants: Array.from({length: variants}, (_, index) => ({id: `${id}_${index}`, calculated_price: {calculated_amount: 39 + index}}))})

test("search hydration and catalogue hydration resolve the same lots without changing native prices", async () => {
  const catalogue = [product("lot2"), product("lot32")], search = structuredClone(catalogue)
  const prices = search.map(item => item.variants?.map(variant => variant.price))
  const load = async (ids: string[]) => ({variants: ids.toReversed().map(id => ({variant_id: id, product_id: id.split("_")[0], quantity_multiple: id.startsWith("lot2_") ? 2 : 32}))})
  await applyVariantQuantityRules(catalogue, load)
  await applyVariantQuantityRules(search, load)
  assert.deepEqual(search, catalogue)
  assert.deepEqual(search.map(item => item.variants?.[0].quantityMultiple), [2, 32])
  assert.deepEqual(search.map(item => item.variants?.map(variant => variant.price)), prices)
})

test("quantity guidance batches at100 variants and validates every batch before changing products", async () => {
  const products = [product("many", 101)], batches: number[] = []
  const load = async (ids: string[]) => {
    batches.push(ids.length)
    return {variants: ids.map(id => ({variant_id: id, product_id: "many", quantity_multiple: 2}))}
  }
  await applyVariantQuantityRules(products, load)
  assert.deepEqual(batches, [100, 1])
  assert(products[0].variants?.every(variant => variant.quantityMultiple === 2))
  const unchanged = [product("many", 101)], before = structuredClone(unchanged)
  await assert.rejects(applyVariantQuantityRules(unchanged, async ids => ids.length === 1 ? {variants: []} : load(ids)), /Incomplete/)
  assert.deepEqual(unchanged, before)
})

test("missing or malformed quantity rules never silently become a lot of one", async () => {
  for (const variants of [[], [{variant_id: "other", product_id: "lot2", quantity_multiple: 2}], [{variant_id: "lot2_0", product_id: "other", quantity_multiple: 2}], ...[0, 1.5, Number.MAX_SAFE_INTEGER + 1].map(value => [{variant_id: "lot2_0", product_id: "lot2", quantity_multiple: value}])]) {
    const products = [product("lot2")], before = structuredClone(products)
    await assert.rejects(applyVariantQuantityRules(products, async () => ({variants})))
    assert.deepEqual(products, before)
  }
  let requested = false
  await applyVariantQuantityRules([], async () => {requested = true; return {variants: []}})
  assert.equal(requested, false)
})
