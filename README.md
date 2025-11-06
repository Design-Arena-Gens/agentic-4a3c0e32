# Spending Compass

Spending Compass is a lightweight personal expense dashboard built with Next.js and Tailwind CSS. Capture purchases in seconds, monitor category budgets, and surface trends without spreadsheets.

## Features
- Quick capture form with category, amount, custom notes, and validation
- Local storage persistence so your data stays on-device
- Month selector, search, and duplicate/delete actions for expense history
- Category budget visualisation with remaining/over-budget indicators
- Summary metrics for total spend, per-day average, and top expense

## Getting started
Install dependencies and start the development server:

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000) to use the app.

## Scripts
- `npm run dev` – start the local development server
- `npm run build` – create a production build
- `npm run start` – run the production build locally
- `npm run lint` – run ESLint

## Deployment
Deploy instantly to Vercel:

```bash
vercel deploy --prod --yes --token $VERCEL_TOKEN --name agentic-4a3c0e32
```

After deployment, verify with:

```bash
curl https://agentic-4a3c0e32.vercel.app
```

## Tech stack
- [Next.js App Router](https://nextjs.org/docs/app)
- [React 19](https://react.dev/)
- [Tailwind CSS](https://tailwindcss.com/)

All data remains in your browser; clearing local storage will reset the tracker.
