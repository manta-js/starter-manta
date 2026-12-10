# starter-manta

Standalone Manta storefront reference, derived from the connected Carbon application. This repository contains the storefront only. It connects to a separately installed Medusa backend and uses Manta Core for company purchasing. The original interface, assets, fonts and third-party notices are preserved.

This is a local Git candidate. No remote repository, npm package or Cloud deployment has been published by this extraction.

Use Node 24.x. Copy `.env.example` to `.env.local` and supply your dedicated backend URL, publishable API key, region and sales channel IDs. Choose `MANTA_COMMERCE_MODE=b2b` or `mixed` to match a Manta backend policy. The standalone storefront also retains the native Medusa consumer path with `MANTA_COMMERCE_MODE=b2c`; it skips company capability endpoints. The Manta application creator itself offers only B2B or mixed. Use a random cookie secret of at least 32 characters. Keep credentials server-side. For HTTPS deployments, set `MANTA_COOKIE_SECURE=true` and pin `MANTA_PUBLIC_ORIGIN`.

```sh
npm ci
npm run dev
```

Open http://localhost:8000. `npm run build` creates the production build. `npm start` listens on the deployment `PORT` (Next default: 3000) and all interfaces; use `PORT=8000 npm start` to reuse the local storefront port. This storefront does not provision a backend, migrations, data, merchant users or Manta plugins. A vanilla Medusa backend covers native consumer commerce; the company journeys require Manta Core and compatible backend routes. UI mode never replaces server-side permission checks.

See `SOURCE.json` for provenance and `THIRD_PARTY_NOTICES.md` for UI, fonts and imagery rights. The standalone dependency lock was checked with npm offline and 32 existing source tests passed. The local extraction has not undergone a fresh dependency installation or build; qualification of the previously integrated application is not claimed as standalone qualification. The repository has no production providers or deployment credentials.
