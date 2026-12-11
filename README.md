# Manta Starter

**The official open-source storefront starter for [Manta](https://mantajs.com).**

Built with Next.js, TypeScript, Tailwind CSS 4 and shadcn/ui. Connect it to any **Medusa 2** backend for retail commerce, or to Manta for company purchasing and mixed B2C/B2B commerce.

![Manta homepage](docs/images/homepage.png)

## Choose your mode

| Mode | Backend | Experience |
| --- | --- | --- |
| `b2c` | Medusa 2 | Public storefront, guest shopping and personal customer accounts. No Manta plugin required. |
| `mixed` | Medusa 2 + Manta | Retail storefront and separate company workspaces. |
| `b2b` | Medusa 2 + Manta | Private company shopping after sign-in. |

Set `MANTA_COMMERCE_MODE` on the server. B2C is the default. Manta is the name of the theme; using its retail storefront does not require the Manta backend extensions. The business features below require Manta Core and its matching backend integration.

## Retail storefront

- Editorial homepage and collection navigation.
- Product search, filters and sorting.
- Product pages with variant selection and quantities.
- Cart drawer and guest or customer checkout.
- Delivery options and backend totals reviewed before ordering.
- Customer registration, sign-in, password recovery, profile and delivery address.
- Order history and confirmation pages.
- Responsive layouts and original Manta demo imagery.

The catalog, prices and orders come from your Medusa backend. Product data and database seeding belong in that backend, not in this repository.

![Manta collection page](docs/images/collection.png)

## Business workspaces with Manta

Switching to a company opens a dedicated application layout with a sidebar, company context and compact search. Customers can switch between their authorized companies and return to their personal account.

- Company catalog and backend-calculated prices.
- Separate carts and orders for each company.
- Quick reorder with variant and quantity selection.
- Company account overview and delivery address.
- Team members, invitations, invitation renewal and revocation.
- Merchant-reviewed, immediate or invitation-only business access, according to your backend settings.

These features require **Manta**. They are not enabled on a standard Medusa-only backend. Permissions and company membership are checked by the backend.

![Manta business workspace](docs/images/business-catalog.png)

![Manta company team](docs/images/business-team.png)

## Installation

### 1. Choose your backend

- **B2C only:** [install Medusa with create-medusa-app](https://docs.medusajs.com/resources/create-medusa-app).

  ```sh
  npx create-medusa-app@latest my-store
  ```

- **B2B or B2C + B2B:** [install Manta with create-manta-app](https://github.com/manta-js/mantajs/tree/main/packages/create-manta-app#start-a-project). Choose the company-only or mixed profile and follow the creator's current installation instructions.

If you already have a Medusa 2 backend, keep it and connect this storefront to it. Manta company features additionally require the matching Manta backend setup. This repository contains only the storefront.

### 2. Clone and install the storefront

Use **Node.js 24.x**.

```sh
git clone https://github.com/manta-js/starter-manta.git
cd starter-manta
npm ci
cp .env.example .env.local
```

### 3. Connect to Medusa

Set your backend's connection values in `.env.local`:

```dotenv
MEDUSA_BACKEND_URL=http://localhost:9000
NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_your_medusa_publishable_key
MEDUSA_REGION_ID=reg_your_region
MEDUSA_SALES_CHANNEL_ID=sc_your_sales_channel

MANTA_COMMERCE_MODE=b2c
MANTA_COOKIE_SECRET=replace-with-a-random-secret-at-least-32-characters-long
MANTA_COOKIE_SECURE=false
```

The **Medusa variables** select the backend, Store API key, pricing region and sales channel. Use the same names whether the backend runs plain Medusa or Manta. Your backend must have products priced for that region/channel and delivery options configured.

The **Manta variables** configure the theme's mode and signed session cookies. They do not install or activate a backend plugin. Generate the cookie secret locally:

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Use a publishable Store key, never an Admin key. Keep `.env.local` out of Git.

Product search uses Medusa's native PostgreSQL Search Module. New Medusa and Manta apps include the product index; run the backend migrations and start its worker to populate it automatically. For an existing Medusa app, follow [Medusa's native search setup](https://docs.medusajs.com/resources/infrastructure-modules/search). The storefront reports a missing index explicitly. It never uses an Admin key for search. Business search uses Manta Core's company-scoped catalogue and keeps company prices.

### 4. Start

```sh
npm run dev
```

Open **http://localhost:8000**. Browse the catalog in retail mode, or sign in with a company customer in a Manta business mode.

## Customization and deployment

Start with `src/components/storefront.tsx` for retail views, `src/components/accounts.tsx` for account/workspace views, `src/components/shells.tsx` for navigation and `src/app/globals.css` for the theme. Replace branding and editorial imagery in `src/components/shared.tsx` and `public/media/`.

The theme's sample currency display is EUR. Checkout currently uses Medusa's `pp_system_default` system provider; connect your live payment provider and adapt currency formatting for your store before taking real payments.

```sh
npm test
npm run typecheck
npm run lint
npm run build
PORT=8000 npm start
```

For HTTPS, set `MANTA_COOKIE_SECURE=true` and `MANTA_PUBLIC_ORIGIN=https://your-store.example` on the deployment server. Configure backend email delivery to use password recovery and invitation emails.

## License

[MIT](LICENSE). Third-party notices are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).


### Accept Company invitations

Both sign-in and registration are available at `/business-invitation`. The page keeps the opaque invitation token in browser memory, removes it from the visible URL, and passes it unchanged through the server to Core. New native identities use `/store/b2b/invitations/claim`; signed-in Customers explicitly accept with `/store/b2b/invitations/accept`. An existing account must use the invited email address. Switching accounts keeps the mounted invitation flow; leaving the page discards its token.

Configure the **backend** environment for the deployed storefront origin:

```dotenv
MANTA_INVITATION_ACCEPT_URL=https://your-store.example/business-invitation
```

This is a Core backend setting, independent of the storefront's `MEDUSA_BACKEND_URL`. It is not a token or a `NEXT_PUBLIC` variable. Core appends its private opaque token when issuing a link. The storefront only needs its existing backend/publishable key/region/channel/session configuration. Expired, revoked and previously accepted links use Core's common unavailable response; the page does not claim which of these occurred. Signing in or registering does not itself accept an invitation.
