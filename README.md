# Manta Starter

**The official open-source storefront starter for Manta and Medusa.**

A monochrome storefront built with Next.js, React, Tailwind CSS 4 and shadcn/ui. Start with a consumer shop on a standard Medusa backend, a private Manta B2B portal, or a combined retail and wholesale experience from the same codebase.

[Quick start](#quick-start) · [Choose your mode](#choose-your-mode) · [Features](#features) · [Demo catalog](#demo-catalog) · [Customization](#customization) · [MIT license](LICENSE)

![Manta retail catalog with the original Manta collection](docs/images/retail-catalog.png)

Screenshots show the connected Manta reference application with synthetic demo data. Private invitation links are redacted.

## Choose your mode

| Mode | Backend | Shopping experience |
| --- | --- | --- |
| `b2c` | Standard Medusa 2 | Public catalog, guest checkout and personal customer accounts. No Manta plugin required. |
| `b2b` | Medusa 2 with Manta Core | Private company shopping. Customers sign in and enter an authorized business workspace. Their personal area remains available for identity and workspace selection. |
| `mixed` | Medusa 2 with Manta Core | Public retail shopping plus a separate business workspace for each company the customer belongs to. |

Choose the mode on the server with `MANTA_COMMERCE_MODE`. Company membership, catalog access, pricing and permissions are enforced by the backend. A URL parameter or browser toggle does not change those permissions.

The storefront is independent of the backend: cloning this repository does not install Medusa, create a database, provision merchant accounts or enable Manta plugins.

## Features

### Retail storefront

- Editorial homepage, collection navigation and responsive product catalog.
- Product search, category and collection filters, and sorting.
- Product variants, size selection, quantities and cart drawer.
- Guest and customer checkout with backend shipping options and totals reviewed before confirmation.
- Customer registration, sign-in, profile, addresses and order history.
- Password recovery screens, using your backend's configured reset and email delivery flow.
- Original Manta product and editorial imagery, fonts and an exportable demo catalog.

### Business workspaces

Entering a company changes the whole layout: a persistent sidebar, compact search bar and company context replace the retail navigation. Customers can switch between their authorized companies and return to their personal account.

- Company catalog and backend-calculated prices.
- Separate carts and orders for each company and the personal account.
- Quick reorder with variant and quantity selection.
- Company account overview and delivery address.
- Team members, invitations, invitation renewal and revocation when enabled by the merchant.
- Company registration, merchant review, immediate access or invitation-only admission according to the backend's settings.
- Explicit recovery for an unconfirmed first company cart and an interrupted guest order confirmation.

![Manta company catalog with workspace selector and sidebar navigation](docs/images/business-catalog.png)

![Company team and invitations in the Manta business workspace](docs/images/business-team.png)

### Commercial plugins

With compatible **Manta Quotation** and **Sales Proposals** plugins enabled on the backend, the storefront also exposes quote requests, received offers, merchant notes, acceptance or refusal, and the resulting orders. Stale offer acceptance is rejected by backend revision checks. Navigation follows the backend's advertised capabilities. Other plugins need their own storefront adapters.

The storefront is the customer interface. Merchants create and manage offers in their backend; this repository does not include an Admin application. Acceptance confirms the commercial agreement and its order, not payment collection.

## Quick start

### 1. Prepare your backend

Use **Node.js 24.x** and an accessible **Medusa 2** backend. The reference integration uses Medusa **2.23.1**.

For every mode, prepare a region with countries, a sales channel, product variants with prices in that region, a shipping option and a publishable API key authorized for the channel. The included sample collection and currency display use **EUR**. The checkout adapter currently selects Medusa's **`pp_system_default`** system payment provider; configure it for local testing.

For `b2b` or `mixed`, install and configure [Manta Core](https://github.com/manta-js/mantajs) on the backend. Match its commerce policy to the storefront: `b2b_only` for `b2b`, `mixed` for `mixed`. Company purchasing requires Core's Store API and the starter capability routes from the matching Manta application integration, not just a vanilla Medusa server. See the [Manta application creator source and setup](https://github.com/manta-js/mantajs/tree/main/packages/create-manta-app) for that backend integration. Invite or approve a customer into a company to test its workspace. Commercial plugins are optional.

### 2. Clone and install

```sh
git clone https://github.com/manta-js/starter-manta.git
cd starter-manta
npm ci
cp .env.example .env.local
```

### 3. Configure the storefront

Edit `.env.local` with values from your backend:

```dotenv
# b2c, b2b or mixed
MANTA_COMMERCE_MODE=b2c
MANTA_BACKEND_URL=http://127.0.0.1:9000
MANTA_PUBLISHABLE_KEY=pk_your_medusa_publishable_key
MANTA_REGION_ID=reg_your_region
MANTA_SALES_CHANNEL_ID=sc_your_sales_channel
MANTA_COOKIE_SECRET=replace-with-a-random-secret-at-least-32-characters-long
MANTA_COOKIE_SECURE=false
```

Generate the cookie secret locally:

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Keep `.env.local` out of Git. These variables are read by the server; do not rename them to `NEXT_PUBLIC_*`. The publishable key is a **Store** key, never an Admin key.

| Setting | Purpose |
| --- | --- |
| `MANTA_COMMERCE_MODE` | Select `b2c`, `b2b` or `mixed`. |
| `MANTA_BACKEND_URL` | Medusa origin reachable by the Next.js server. |
| `MANTA_PUBLISHABLE_KEY` | Publishable Store API key for the sales channel. |
| `MANTA_REGION_ID` | Region used for the catalog and checkout. |
| `MANTA_SALES_CHANNEL_ID` | Sales channel for this storefront. |
| `MANTA_COOKIE_SECRET` | Random secret of at least 32 characters for signed session references. |
| `MANTA_COOKIE_SECURE` | Set to `true` when serving over HTTPS. |
| `MANTA_PUBLIC_ORIGIN` | Pin the public HTTPS origin when deploying behind a proxy. |

The optional `MANTA_DEPLOYMENT_B2C`, `MANTA_DEPLOYMENT_MIXED` and `MANTA_DEPLOYMENT_B2B` settings link the demo switcher to other, separately configured installations. They do not change the mode of the current deployment.

### 4. Start

```sh
npm run dev
```

Open **http://localhost:8000**. In B2C or mixed mode, browse the public catalog. In B2B mode, sign in with a backend customer account and select its company workspace.

If the catalog is empty, check region/channel assignments and variant prices, or import the optional Manta demo collection below. A company workspace additionally requires an active company membership. The frontend and backend modes must agree.

## Demo catalog

The seed includes four original Manta products with AI-generated demo imagery, six sizes per product, EUR retail prices and the same local images used by this storefront. It adds missing `manta-*` product handles without replacing existing products. Use a demo database: inventory tracking is disabled for these sample variants.

Export the portable bundle:

```sh
npm run seed:export -- --output /absolute/path/manta-seed
```

Keep this storefront's `/media` assets accessible. Copy the exported backend bundle to your Medusa application's `src/scripts/manta-seed/`, then run **from the backend directory**:

```sh
export MANTA_SEED_STOREFRONT_URL=http://localhost:8000
export MANTA_SEED_SALES_CHANNEL_ID=sc_your_sales_channel
export MANTA_SEED_SHIPPING_PROFILE_ID=sp_your_shipping_profile
npx medusa exec ./src/scripts/manta-seed/seed-medusa.mjs
```

EUR must already be enabled in the Medusa store, and the sales channel and shipping profile must exist. Use an asset URL reachable from the environment consuming the images; `localhost` is for a local setup only. The product seed does not provision regions, companies, memberships, wholesale price lists, shipping options or payment providers. See [the seed notes](seed/README.md).

## Customization

| What to change | Where to start |
| --- | --- |
| Logo, shared elements and money formatting | `src/components/shared.tsx`, `src/lib/data.ts` |
| Retail header and business sidebar | `src/components/shells.tsx` |
| Homepage, catalog, product and checkout views | `src/components/storefront.tsx` |
| Customer account, company, team and reorder views | `src/components/accounts.tsx` |
| Sign-in, registration and editorial content | `src/components/content.tsx` |
| Theme, typography and component styles | `src/app/globals.css`, `src/components/ui/` |
| Backend data and company API adapters | `src/lib/server/commerce.ts`, `src/lib/server/company-protocol.ts` |
| Backend product image mapping | `src/lib/server/mapping.ts`, `src/lib/server/catalog-image.ts` |
| Demo products and local media | `src/lib/catalog-seed.json`, `public/media/` |

The live catalog, prices and orders come from Medusa. Editing `catalog-seed.json` changes the exportable sample collection, not an already populated backend. Replace the sample brand and imagery with your own, adapt currency formatting for other currencies, and connect your payment provider before accepting real payments.

## Checks and deployment

```sh
npm test
npm run typecheck
npm run lint
npm run build
PORT=8000 npm start
```

`npm start` serves the production build on `0.0.0.0` and uses `PORT` (Next.js defaults to 3000). Set the environment variables on the deployment server. For HTTPS, set `MANTA_COOKIE_SECURE=true` and `MANTA_PUBLIC_ORIGIN=https://your-store.example`, and configure a trusted reverse proxy.

Before going live, integrate your actual payment/shipping providers and backend email delivery. Offers that require unsupported payment options cannot be accepted by this adapter. Verify your complete storefront/backend combination; the sample system-payment integration is not a production payment integration.

## License and contributing

[MIT](LICENSE). Use, modify and distribute the starter for personal or commercial projects. Third-party UI and font licenses are preserved in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The Manta name and logo identify the demo brand; the code license does not grant trademark rights.

Bug reports and contributions are welcome through [issues](https://github.com/manta-js/starter-manta/issues) and pull requests. Please include the mode, Medusa/Manta versions and steps to reproduce, without credentials or customer data.
