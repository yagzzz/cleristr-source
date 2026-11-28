# ClerisTR · Storefront

ClerisTR is a Turkish apparel storefront with a product catalogue, cart, checkout, customer accounts and an administration area. The application uses Next.js, React, TypeScript and a libSQL database.

![ClerisTR product catalogue in a local demo](docs/screenshots/storefront.png)

<details>
<summary>Product detail view</summary>

![ClerisTR product gallery, variant picker and product details](docs/screenshots/product.png)

</details>

## Application areas

| Area | What it covers |
| --- | --- |
| Storefront | Catalogue filters, product details, media and localisation |
| Shopping | Cart, checkout and payment-provider integration |
| Accounts | Registration, sign-in, favourites and profile settings |
| Administration | Products, media, access management and support workflows |
| Notifications | Email and automation integrations configured per installation |

## Run a local demo

Use Node.js 22 or later and npm. Copy `.env.example` to `.env.local`, review the configuration, and use a local database for the demo.

```sh
npm ci
npm run db:migrate
npm run db:seed
npm run dev
```

Open `http://localhost:3000/magaza` to browse the seeded catalogue. The screenshots show sample catalogue data from a local installation. External payment, email and automation services require your own configuration.

## Configure and test

- `DATABASE_URL` sets the database location.
- `APP_URL` sets the origin used for links and callbacks.
- Configure private provider credentials in `.env.local` or your deployment environment.
- Generate a new `CRON_SECRET` when you configure the automation worker.

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

## Source layout

- `src/app/` — storefront, administration pages and API routes
- `src/components/` — shared React components and store UI
- `src/db/` — schema definitions and SQL migrations
- `scripts/` — database migration, demo data and administrative utilities
- `public/media/` — catalogue and storefront assets
- `docs/screenshots/` — screenshots from an isolated demo installation
