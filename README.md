# Gen8r Prototype

A working mock of the first-run path, built to test the stack picks before they are fixed:
TypeScript, Next.js, Tailwind, shadcn/ui and Postgres, with a fake engine behind a real interface.

## Run it

```bash
npm install
npm run build && npm start      # or: npm run dev
```

Open http://localhost:3000 at phone width. The **Mock** button (top right) switches the fake
engine between real time, 20x faster and instant, and turns failures on: an unreadable website,
rejected photos, a rejected publish.

Data lives in `.data/` (an in-process Postgres and uploaded files). Delete the folder to start clean.

## What is real and what is fake

| Part | State |
|---|---|
| Screens, design tokens, components | Real |
| Schema, migrations, API routes, validation | Real, on in-process Postgres |
| Look rendering (four looks, carousel slides, reel frames) | Real: resvg and sharp, bundled fonts |
| The old platform's overlay renderer | Real, copied unchanged into `packages/engines` |
| Business research, photo check, copy writing | Fake, with real job durations |
| Reel video, publishing, sign-in, payment | Fake |

## The ground rules, and what enforces each

```bash
npm run check    # lint + types + schema check + comment check
```

| Rule | Enforced by |
|---|---|
| Screens set type through `<Text role>` only | `eslint.config.mjs` |
| No one-off sizes, raw colours or inline styles in a screen | `eslint.config.mjs` |
| No words in a screen; all copy in `src/copy/words.ts` | `eslint.config.mjs` |
| Screens use parts from `src/ui` only | `eslint.config.mjs` |
| Layers: `core` < `engine` < `server` < routes; the browser reaches the server through `src/client/api` | `eslint.config.mjs` |
| No file over 300 lines | `eslint.config.mjs` |
| A field is named once, in `src/core/schema.ts` | TypeScript, `drizzle-zod` |
| Table and field naming, real references, a brand on every row, no unread field | `scripts/check-schema.ts` |
| Comments are short, say why, and cite no ticket or history | `scripts/check-comments.mjs` |
| One route helper, one error shape | `src/server/route.ts` |
| Every funnel step is logged | `src/server/steps.ts`, read at `/dev/steps` |

## Add a screen

```bash
npm run new:screen -- Help help "Need a hand?"
```

Creates the screen, its page, its address and its words. A new table goes in `src/core/schema.ts`,
then `npm run db:generate` writes the migration.

## Layout

```
src/core      names, schema, contracts, shared drawing code. Depends on nothing.
src/engine    the engine interface, the fake engine, the renderer
src/server    route helper, services, storage, step log, entitlements
src/app       pages and API routes
src/client    typed API client, data hook, address table
src/ui        tokens, components and the screen template
src/copy      every word a customer reads
src/screens   the screens
src/dev       mock controls, step log view, component gallery
packages/engines   code carried over from the current platform, unchanged
```

## The look

The look follows the Gen8r design system: black and white by default
(light or dark with the device), or the customer's own colour.

- The values live in `src/app/globals.css` as nine colour roles.
- `src/core/look.ts` works out the My colour theme from one brand colour.
- To try it, open the Mock panel at the top of any screen and change "App look".
  The choice is kept on the device only; it becomes a brand setting when the
  settings screen is built.

## Hosting a preview

Local work needs nothing: the database runs in-process and files go to
`.data/`. A host that keeps no disk needs two settings.

| Setting | What it does |
| --- | --- |
| `DATABASE_URL` | Address of a hosted Postgres. The build brings it up to date before the app is built. |
| `BLOB_READ_WRITE_TOKEN` or `BLOB_STORE_ID` | Either one sends files to Vercel Blob storage. Vercel sets them when a Blob store is connected. |
| `BLOB_ACCESS` | Optional: `private` or `public`, matching how the store was created. Left out, the app finds out by trying. |

The pretend engine's settings (the Mock panel) are kept in memory, so on a
host that runs several copies of the app they may not stick.
