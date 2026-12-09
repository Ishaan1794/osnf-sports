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

Regenerate the downloadable licensing notice after changing source metadata:

```bash
npm run legal:pdf
```

Only competitions with a verified commercial-use source are enabled. Other competitions are shown as unavailable; the app never fabricates events. Review [SOURCES.md](./SOURCES.md) for provider coverage and terms.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
