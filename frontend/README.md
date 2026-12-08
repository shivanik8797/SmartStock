# SmartStock frontend — Emerald Intelligence

A compact React/Vite frontend using the locked Dark Intelligence design, Emerald palette, Inter and Space Grotesk, R3F/Drei, and ECharts.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Open a local workspace, create a shop, then add your own products. No sample business records are seeded. Use non-sensitive test information only.

```sh
npm test
npm run build
npm run preview
```

## Scope

Local browser persistence supports shop switching, inventory, purchases, POS stock deduction, receipt printing, basic directories and ledger notes, stock alerts, monthly calendar, sales chart, and rule-based stock outlook. Dark/light themes and responsive navigation are included. The local workspace entry is not secure authentication. The AI workspace and contextual panel are rule-based, not an LLM. The API helper is an integration boundary and is not wired into the pages. The service worker caches public application resources; it is not a transaction synchronization engine.

Production work still required: backend authentication and authorization, database persistence, audit trails, robust money/tax calculations, linked returns and credit payments, discount/partial payment workflows, batch/variant modeling, full stock transfers, CSV import/export, weekly calendar, advanced reporting, multilingual UI, web push subscription and delivery, offline sync and idempotency. Do not use for real customer or financial records until those are implemented and tested.

## Verification

Three domain unit tests passed in the generation environment. JavaScript/JSX syntax was parsed locally. Dependency installation was blocked by unavailable package cache; production build and browser testing were not performed.
