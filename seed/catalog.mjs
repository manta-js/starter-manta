export function medusaProducts(catalog, { baseUrl, salesChannelId, shippingProfileId }) {
  const origin = new URL(baseUrl)
  if (!["http:", "https:"].includes(origin.protocol) || origin.username || origin.password) {
    throw new Error("Use an HTTP(S) storefront URL without credentials.")
  }
  if (!salesChannelId || !shippingProfileId)
    throw new Error("Select a sales channel and shipping profile.")
  return catalog.products.map((product) => {
    const image = new URL(`/media/${product.image}`, origin).href
    return {
      title: product.name,
      handle: `manta-${product.id}`,
      description: `${catalog.brand} ${product.color.toLowerCase()} cotton essentials. Original Manta demo collection.`,
      status: "published",
      thumbnail: image,
      images: [{ url: image }],
      shipping_profile_id: shippingProfileId,
      sales_channels: [{ id: salesChannelId }],
      options: [{ title: "Size", values: catalog.sizes }],
      variants: catalog.sizes.map((size) => ({
        title: size,
        sku: `MANTA-${product.id.toUpperCase()}-${size}`,
        manage_inventory: false,
        options: { Size: size },
        prices: [{ currency_code: catalog.currency, amount: product.price }],
      })),
      metadata: { demo_brand: catalog.brand, manta_seed_version: catalog.version, demo_only: true },
    }
  })
}
