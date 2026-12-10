import test from "node:test"
import assert from "node:assert/strict"
import { readFile, access } from "node:fs/promises"
import { medusaProducts } from "../seed/catalog.mjs"
const catalog = JSON.parse(
  await readFile(new URL("../src/lib/catalog-seed.json", import.meta.url), "utf8")
)
test("all catalog and editorial images ship locally with Manta provenance", async () => {
  assert.equal(catalog.brand, "manta®")
  const files = [catalog.editorial, ...catalog.products.map((product) => product.image)]
  assert.equal(new Set(files).size, 5)
  for (const image of files) {
    assert.match(image, /^manta-[a-z-]+\.webp$/)
    await access(new URL(`../public/media/${image}`, import.meta.url))
  }
  const manifest = JSON.parse(
    await readFile(new URL("../public/media/ASSETS.json", import.meta.url), "utf8")
  )
  assert.deepEqual(manifest.assets.map((asset) => asset.file).sort(), files.sort())
})
test("Medusa seed maps the same four products to 24 uniquely named EUR variants", () => {
  const products = medusaProducts(catalog, {
    baseUrl: "https://demo.example.test",
    salesChannelId: "sc_demo",
    shippingProfileId: "sp_demo",
  })
  assert.equal(products.length, 4)
  const variants = products.flatMap((product) => product.variants)
  assert.equal(variants.length, 24)
  assert.equal(new Set(variants.map((variant) => variant.sku)).size, 24)
  for (const [index, product] of products.entries()) {
    assert.equal(
      product.thumbnail,
      `https://demo.example.test/media/${catalog.products[index].image}`
    )
    assert.equal(product.variants[0].prices[0].amount, catalog.products[index].price)
    assert.equal(product.variants[0].prices[0].currency_code, "eur")
    assert.equal(product.shipping_profile_id, "sp_demo")
    assert.deepEqual(product.sales_channels, [{ id: "sc_demo" }])
  }
})
test("seed requires an explicit deployment URL, sales channel and shipping profile", () => {
  const config = {
    baseUrl: "https://demo.example.test",
    salesChannelId: "sc_demo",
    shippingProfileId: "sp_demo",
  }
  assert.throws(() => medusaProducts(catalog, { ...config, baseUrl: "file:///tmp" }))
  assert.throws(() =>
    medusaProducts(catalog, { ...config, baseUrl: "https://secret:password@example.test" })
  )
  assert.throws(() => medusaProducts(catalog, { ...config, salesChannelId: "" }))
  assert.throws(() => medusaProducts(catalog, { ...config, shippingProfileId: "" }))
})
