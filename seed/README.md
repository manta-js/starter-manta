# Original Manta demo catalog

`src/lib/catalog-seed.json` defines the portable seed; the connected storefront loads its runtime catalog and prices from Medusa. Its four products and six sizes share the exact same original `manta®` packshots as the exported seed. All imagery is AI-generated for this collection; no Carbon or Medusa stock image is included. `public/media/ASSETS.json` records image hashes.

Export a portable bundle with `npm run seed:export -- --output /absolute/path/manta-seed`. It contains the catalog, local media, native Medusa product mapping and an additive seed entry point. Copy `public/media` into the storefront's public directory. Keep it served at stable `/media` URLs, without a temporary development tunnel.

For a Medusa 2 backend, copy the remaining bundle into `src/scripts/manta-seed/`. Set `MANTA_SEED_STOREFRONT_URL`, `MANTA_SEED_SALES_CHANNEL_ID` and `MANTA_SEED_SHIPPING_PROFILE_ID` for the intended demo installation. Run `npx medusa exec ./src/scripts/manta-seed/seed-medusa.mjs` from that backend. The script requires EUR enabled in the store and existing channel/profile IDs and adds only missing `manta-*` handles. It does not update, delete or replace existing products. Use a demo database.

The seed creates EUR retail prices and deliberately disables inventory tracking for the demo variants. This portable catalog exporter does not create Core pricing rules, company memberships, tax regions, shipping options or payment providers. Provision those in the backend composition. The connected integration recipe maintains separate real B2C, mixed and B2B databases with native customer accounts, company memberships and Medusa professional price lists. That instance provisioning is separate from this additive product-only exporter.
