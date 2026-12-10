import { readFile } from "node:fs/promises"
import { medusaProducts } from "./catalog.mjs"

// Copy the exported seed bundle into a Medusa 2 backend, then use `medusa exec`.
export default async function seedManta({ container }) {
  if (!process.env.MANTA_SEED_STOREFRONT_URL)
    throw new Error(
      "Set MANTA_SEED_STOREFRONT_URL to the storefront serving the bundled /media assets."
    )
  const catalog = JSON.parse(await readFile(new URL("./catalog.json", import.meta.url), "utf8"))
  const { createProductsWorkflow } = await import("@medusajs/medusa/core-flows")
  const { ContainerRegistrationKeys } = await import("@medusajs/framework/utils")
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const salesChannelId = process.env.MANTA_SEED_SALES_CHANNEL_ID
  const shippingProfileId = process.env.MANTA_SEED_SHIPPING_PROFILE_ID
  const products = medusaProducts(catalog, {
    baseUrl: process.env.MANTA_SEED_STOREFRONT_URL,
    salesChannelId,
    shippingProfileId,
  })
  const { data: channels } = await query.graph({
    entity: "sales_channel",
    fields: ["id"],
    filters: { id: salesChannelId },
  })
  const { data: profiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
    filters: { id: shippingProfileId },
  })
  if (!channels.length || !profiles.length)
    throw new Error(
      "Selected sales channel or shipping profile does not exist. Run the initial backend setup first."
    )
  const { data: stores } = await query.graph({
    entity: "store",
    fields: ["id", "supported_currencies.currency_code"],
  })
  if (
    !stores.some((store) =>
      store.supported_currencies?.some((currency) => currency.currency_code === catalog.currency)
    )
  )
    throw new Error("Enable EUR in the demo store before seeding this catalog.")
  const { data: existing } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
    filters: { handle: products.map((product) => product.handle) },
  })
  const known = new Set(existing.map((product) => product.handle))
  const missing = products.filter((product) => !known.has(product.handle))
  if (!missing.length) {
    logger.info("Manta catalog already present. Existing products left unchanged.")
    return
  }
  await createProductsWorkflow(container).run({ input: { products: missing } })
  logger.info(`Created ${missing.length} Manta demo products. Existing products left unchanged.`)
}
