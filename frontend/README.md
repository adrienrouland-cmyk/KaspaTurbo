# KaspaTurbo dashboard

Next.js 16 owner dashboard: landing page (`/`), Dashboard (`/app`), Launch & deploy (`/app/deploy`) and Visualizer (`/app/visualizer`).

```sh
npm ci
npm run dev -- --port 3100          # demo mode: fictional data kept in the browser
NEXT_PUBLIC_TURBO_API=http://127.0.0.1:8787 npm run dev -- --port 3100   # with `npm run api` at the repository root
```

`src/lib/api.ts` is the client for the [dashboard HTTP API](../API_CONTRACTS.md#dashboard-http-api). In live mode the wallet bar, the deploy form and the fleet use real wallet and journal data. The charts, bill tiles and visualizer still read `src/lib/mock.ts`.

Demo helpers: `/app?demo=reset` returns to the first-connection state, `/app?demo=ready` starts with a wallet. Both apply to demo mode only.
