# OSNF Sports

A server-rendered sports schedule and results app. Its only active data provider is OpenLigaDB, whose sports data is licensed under ODbL 1.0 for commercial use with attribution and applicable share-alike obligations.

Visit `/resources` for the active provider, license, attribution, and downloadable [legal.pdf](./public/legal.pdf). The site footer also contains the provider attribution and OSNF contact details.

## Development

```bash
npm install
npm run dev
```

## Verification

```bash
npm run lint
npm run build
npm run check:sources
```

## Cloudflare Workers

The current deployment is available at [osnf-sports.osnf-sports.workers.dev](https://osnf-sports.osnf-sports.workers.dev).

Authenticate Wrangler once with `npx wrangler login`, then use:

```bash
npm run preview
npm run deploy
```

Cloudflare builds disable Next.js Cache Components because they currently hang in the Workers runtime. Regular `npm run build` keeps the project's existing cache settings. Cloudflare recommends using a custom domain or Workers route rather than `workers.dev` for business-critical production traffic.

Regenerate the downloadable licensing notice after changing source metadata:

```bash
npm run legal:pdf
```

Only competitions with a verified commercial-use source are enabled. Other competitions are shown as unavailable; the app never fabricates events. Review [SOURCES.md](./SOURCES.md) for provider coverage and terms.

## Learn More

- [Next.js documentation](https://nextjs.org/docs)
- [Cloudflare Workers documentation](https://developers.cloudflare.com/workers/)
