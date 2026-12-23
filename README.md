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

Configure `manta` in `next.config.ts` for company commerce, then rebuild. With no `manta` key, the starter uses native B2C. Manta is the name of the theme; using its retail storefront does not require the Manta backend extensions. The business features below require Manta Core and its matching backend integration.

## Company API context

Use the matching Manta backend from beta 5. For each company request, the storefront server sends the active workspace in `X-Manta-Company-Id`. For example, both companies use `GET /store/b2b/orders` with different headers. The backend checks the signed-in buyer’s membership. Personal shopping and account-wide requests such as `GET /store/b2b/me/companies` omit the header.

Keep authenticated requests uncached. If you add a client cache, include the customer and company in every key and discard stale responses when the workspace changes.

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

MANTA_COOKIE_SECRET=replace-with-a-random-secret-at-least-32-characters-long
MANTA_COOKIE_SECURE=false
```

The **Medusa variables** select the backend, Store API key, pricing region and sales channel. Use the same names whether the backend runs plain Medusa or Manta. Your backend must have products priced for that region/channel and delivery options configured.

The **Manta variables** configure signed session cookies and infrastructure; commerce composition belongs to the typed `manta` option in `next.config.ts`. They do not install or activate a backend plugin. Generate the cookie secret locally:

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

## Deploy on Vercel

Start with a running Medusa v2 backend over HTTPS. Publish at least one product with a price in your region and assign it to the sales channel covered by your Store publishable key. Use a publishable key here. Keep admin credentials out of the storefront.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fmanta-js%2Fstarter-manta&env=MEDUSA_BACKEND_URL%2CNEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY%2CMEDUSA_REGION_ID%2CMEDUSA_SALES_CHANNEL_ID%2CMANTA_COOKIE_SECRET%2CMANTA_COOKIE_SECURE%2CMANTA_PUBLIC_ORIGIN&envDescription=Use+your+Medusa+Store+settings%2C+a+fresh+cookie+secret+of+32%2B+characters%2C+true+for+secure+cookies+and+your+HTTPS+storefront+origin.&envLink=https%3A%2F%2Fgithub.com%2Fmanta-js%2Fstarter-manta%23customization-and-deployment)

Enter the backend URL, publishable key, region ID and sales channel ID. The default build supports retail. Configure company purchasing in `next.config.ts` before building a business storefront. Company purchasing requires a matching Manta backend. Generate a new cookie secret with `openssl rand -hex 32`. Set `MANTA_COOKIE_SECURE` to `true` and `MANTA_PUBLIC_ORIGIN` to the final HTTPS storefront origin. Allow that origin on the backend. If the assigned domain differs, update both configurations and redeploy.

Check a product price and add it to the cart before sharing the store.

## Customization and deployment

Start with `src/components/storefront.tsx` for retail views, `src/components/accounts.tsx` for account/workspace views, `src/components/shells.tsx` for navigation and `src/app/globals.css` for the theme. Replace branding and editorial imagery in `src/components/shared.tsx` and `public/media/`.

The theme's sample currency display is EUR. Checkout reads the Region's actual native payment providers. This starter supports the native system test provider and authenticated Bank transfer when that optional plugin is configured; other providers require their own payment UI adapter. The system provider never charges a card. Adapt the theme's currency formatting for your store.

```sh
npm test
npm run typecheck
npm run lint
npm run build
PORT=8000 npm start
```

For CI builds with limited disk space, run `MANTA_BUILD_CACHE=false npm run build` to disable Webpack caching. Omitting this variable preserves the default cache behavior. Only the exact value `false` disables the cache; the option does not change application features.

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

### Optional commerce extensions

The local build selects its plugin adapters. Match that explicit selection with the plugins registered in the backend. A selected plugin missing from the backend produces an explicit error on its journey. Native stock, access, payment availability and Bank operational settings remain backend checks.

Company product minimums are read for the displayed product and aggregate variants already in the cart. Checkout also displays the server's merchandise minimum evaluation. The server revalidates every purchase; the browser display is not permission. Multi-line Company additions use the candidate Core's atomic `{items:[...]}` route; single additions keep the compatible `{variant_id,quantity}` form.

Company Credit is selected explicitly in the Company workspace, with optional amount, available balance, native applied/remaining totals and paginated movement history. Complete the credit choice before preparing payment. Once a native payment attempt exists, credit editing is locked until a controlled backend cancellation; no session is silently deleted. Full credit coverage needs no additional Bank session.

Review order prepares the selected available payment method and binds approval to native totals, delivery, payment session and credit lines. A changed provider or credit state invalidates that approval. Bank instructions/reference and private PDF/PNG/JPEG proof (maximum5MiB) appear after preparation. Proof does not record receipt of funds. Existing Bank Orders retain their authenticated evidence and native received/remaining history after deactivation. Guest Bank checkout is not offered.

All commerce operations go through explicit same-origin BFF actions with httpOnly authentication. Browsers never receive backend auth tokens or choose upstream URLs; proof data is not stored in localStorage. Backend permissions revalidate current Company/Buyer access on each operation.

## Company access in Core

Admins and Members can both place orders in Core. Only an Admin of the selected company can view, create or revoke its invitations in the storefront. An Admin can renew Member invitations. Only the merchant can renew an Admin invitation. Enter the colleague’s email address. Core adds the recipient as a Member after they accept the invitation. There is no role selector on the invitation form.

Under Team, an Admin can choose **Make Admin** or **Make Member** for another buyer. Access applies only to the selected company and never grants merchant dashboard access.

### Existing installations with explicitly configured integrations

The following notes apply only to installations that already use these integrations. Lists and Approvals require matching backend plugins and entries in `next.config.ts` under `manta.plugins`. Rebuild after changing that configuration.

Saved lists support multiple personal lists in mixed commerce, shared company lists and published merchant templates. The Lists settings independently enable these uses. A template can be added directly to the current cart or copied into an independent list. Adding selected lines or the whole list resolves current prices, stock and purchase rules on the backend; the list does not reserve stock or freeze prices.

Purchase quantities use the variant's multiple. A variant sold in twos can be ordered as 2, 4 or 6 units; one red variant and one blue variant do not form a lot of two. Prices and stock remain expressed per unit.

In **Purchase approvals**, a company admin can pick a member and choose unlimited purchases (the default), approval for every order, a per-order limit or a monthly budget. The monthly calculation includes orders and pending payment reservations in the current calendar month (UTC). An order exactly at the limit is allowed. Purchases in a different currency from a monetary limit require review.

When approval is required, the member submits the reviewed cart or accepted proposal. An admin can reject the request or approve it and finish checkout. After a rejection, the requester can read the admin’s optional message in **Purchase approvals** and choose **Open cart** to correct the order. Checkout recalculates whether approval is needed. A new request preserves the previous decision in history. For a negotiated purchase, **View proposal** opens the agreed offer. The order counts toward the requesting member’s spending. Only company admins can see **Team spending**. Configure the matching backend plugin and Core checkout extension before enabling this feature.

### Build-time commerce configuration

`next.config.ts` is the only composition authority. The standalone file has no `manta` key and uses native Medusa B2C. To enable company commerce, add a typed option inside its existing `withManta` wrapper:

```ts
export default withManta({
  // Native Next options stay here.
  /* BEGIN MANTA CONFIG */
  manta: {
    commerce: { mode: "mixed" }, // or "b2b_only", matching Core conventions
    plugins: ["quotation", "sales-proposals", "company-credit", "lists",
      "sales-representative", "bank-transfer", "documents"],
    lists: { personal: true, company: true, templates: true },
  },
  /* END MANTA CONFIG */
})
```

`MantaConfig` and `MantaPluginId` are exported as types from `scripts/manta-next-config.mjs`. The helper removes `manta` before returning native Next options. Unknown modes, plugin IDs, duplicate selections and invalid list options fail the build. Approvals and Purchase Rules are known optional IDs (`approvals`, `purchase-rules`) and remain excluded from the CLI launch selection. Without Manta configuration, do not set a `b2c` mode: omit the key entirely.

Use `npm run commerce:generate` (`next typegen`) to regenerate `.manta/generated/` through Next's official configuration loader. Tests and type checks use that same command; `next dev` and `next build` trigger the wrapper directly. Optional environment expressions in `next.config.ts` are evaluated for the build. Production `next start` never regenerates composition: changing the source or an environment value requires a rebuild to change the artifact.

To remove Quotation, remove its ID from `manta.plugins` and rebuild. Sales Proposals keeps the shared agreement and native Draft engine. Restore the ID and rebuild to restore its journey. Configure matching backend plugins in `medusa-config.ts`; backend identity, Company access, stock and financial checks remain authoritative. The generated manifest contains only public composition data, never infrastructure URLs or secrets. The former separate storefront configuration file is no longer read.

### Test card payments with Stripe

Enable the Medusa Stripe provider (`pp_stripe_stripe`) in the checkout region.
Set `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` to the matching Stripe publishable test
key before building the storefront. Keep the Stripe API and webhook secrets
on the Medusa server. Live keys are unsupported in this test integration.

Choose **Card · Stripe** when placing an order from a cart or a Sales Proposal.
Enter a [Stripe test card](https://docs.stripe.com/testing) and complete any
authentication challenge. The system test payment remains available when enabled
in the region. It does not charge a card.

With Purchase Approvals enabled, a member who needs approval can send the
request without entering card details. The submitted cart stays with its request.
New catalogue additions go into a separate cart. After rejection, open
**Approvals → Edit purchase → Add products** to update the original purchase
and review the new total at checkout. After approval, the requester or any
active company admin can place the order once. A member within their limit can pay
directly. A card decline or an authentication challenge does not authorize
a second order. Check the existing purchase before retrying.
