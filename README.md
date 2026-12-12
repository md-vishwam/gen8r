# Gen8r

Gen8r is a social media content generation platform. The user puts in their
thought and Gen8r brings it alive for marketing.

This repository is the clean rebuild. The older platform lives in
`md-vishwam/instagrammer` and keeps running for existing customers.

## Branches

| Branch | What it holds |
| --- | --- |
| `main` | The app. Work that has been agreed, arriving by pull request. |
| `prototype` | A place to try the experience on the pretend engine before it is agreed. Nothing in it talks to a real service. |

## Where it stands

The whole customer path runs end to end on a pretend engine, in the agreed
look. Real parts replace the pretend ones one at a time, behind the same
interface, so no screen, route or table changes when one is swapped.

| Part | State |
|---|---|
| Screens, design values, components | Real |
| Schema, migrations, API routes, validation | Real, on Postgres |
| Look rendering (four looks, carousel slides, reel frames) | Real: resvg and sharp, bundled fonts |
| The old platform's overlay renderer | Real, copied unchanged into `packages/engines` |
| Business research, photo check, writing | Pretend, with real job durations |
| Sign-in by emailed link, file storage on R2 | Real |
| Publishing to Instagram through Postproxy | Real when its settings are set, to allowlisted accounts only |
| Reel video, payment | Pretend |

The pretend engine stays after the real one arrives: tests and screen work
run against it, so nothing is published or paid for by accident.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000 at phone width. With no settings the database runs
in-process and files go to `.data/`; delete that folder to start clean.

To use a hosted database, put its address in a file named `.env` (git ignores
it) and bring the database up to date:

```bash
# .env
DATABASE_URL=postgresql://...

npm run db:migrate
```

Files go to Cloudflare R2 when its four settings are in `.env`. The bucket
stays private and the app serves every file itself.

```bash
# .env
R2_ENDPOINT=https://<account id>.r2.cloudflarestorage.com
R2_BUCKET=<bucket name>
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...

npm run check:r2    # writes a small file, reads it back, never prints a key
```

### Sign-in

Customers sign in with an emailed link; there are no passwords. Whoever starts
a run can use it in that browser until they give an email at "Keep your set".
The link then ties the brand to their account, and from then on only that
account can open it.

Without a mail key, emails are not sent: each one is printed in the terminal
and saved in `.data/outbox`, so the link can be opened from there. To send real
email:

```bash
# .env
RESEND_API_KEY=...
EMAIL_ALLOWLIST=you@example.com,other@example.com   # "*" sends to anyone
```

Until `EMAIL_ALLOWLIST` is `*`, mail goes only to the addresses on it, so a
test copy never writes to a stranger. Mail comes from `Gen8r <hello@gen8r.ai>`
unless `EMAIL_FROM` says otherwise.

The two forms that send email, "Keep your set" and "Sign in", run a Cloudflare
Turnstile check when they are sent, so a bot cannot use them to mail strangers
from our domain. Most people never see it; someone Cloudflare is unsure about
gets a box to tick under the email field. Without keys the check is skipped,
which is safe only while the allowlist keeps mail to our own addresses: a
production copy with `EMAIL_ALLOWLIST=*` and no secret refuses to send links.

```bash
# .env — Cloudflare's test keys, which pass on any address including localhost
NEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
```

The site key is built into the page, so set it before `next build`. If
Cloudflare cannot be reached the request goes through, and the per-address and
per-requester limits still hold.

### Reels

A reel is a storyboard of the customer's photos, one line each, and an end
card. The app draws those pictures, and `workers/reel/render.mjs` turns them
into a 9:16 MP4 with ffmpeg: a slow zoom or pan on each photo, the line fading
in, crossfades, then the end card. The worker holds no keys and imports nothing
from the app, so the same script runs on a laptop and as a Cloud Run job.

On a laptop with ffmpeg (`brew install ffmpeg` on a Mac), reels render for
real, in about 30 seconds. Without ffmpeg the storyboard is real and the video
is a countdown. `REEL_RUNNER=local` or `REEL_RUNNER=pretend` chooses outright;
a production copy pretends unless told otherwise, because a small app box should
never run ffmpeg.

```bash
node workers/reel/render.mjs spec.json        # render one reel from a spec
docker build -t reel-worker workers/reel      # the Cloud Run job image
```

Measured at 2 vCPU: a 14.5 second reel renders in about 23 seconds and peaks
near 700 MB. The job gets 2 GiB for headroom, and `WORKER_CPUS` must match its
CPUs: ffmpeg on Cloud Run sees every core on the host and would otherwise start
enough threads to run out of memory.

The **Mock** button at the top of each screen changes how fast the pretend
engine works and turns failures on: an unreadable website, rejected photos, a
rejected publish.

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
| `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Send files to Cloudflare R2. All four or none; they win over Vercel Blob. |
| `BLOB_READ_WRITE_TOKEN` or `BLOB_STORE_ID` | Either one sends files to Vercel Blob storage. Vercel sets them when a Blob store is connected. |
| `BLOB_ACCESS` | Optional: `private` or `public`, matching how the store was created. Left out, the app finds out by trying. |
| `APP_URL` | The site's own address, used in emailed links. Required in production. With `https://`, the session cookie is sent over https only. |
| `RESEND_API_KEY`, `EMAIL_ALLOWLIST` | Send email through Resend, to the allowlisted addresses only (`*` for anyone). `EMAIL_FROM` changes the sender. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | The Cloudflare Turnstile widget's keys, for the bot check on the two email forms. Required in production once `EMAIL_ALLOWLIST` is `*`. The site key is read at build time. |
| `POSTPROXY_API_KEY`, `POSTPROXY_PROFILES` | Publish for real through Postproxy, for development and test. `POSTPROXY_PROFILES` lists the only accounts this copy may post to, as `instagram=<profile id>,facebook=<profile id>`, and links them without a sign-in. |
| `POSTPROXY_CONNECT` | `hosted` (production, with no `POSTPROXY_PROFILES`): each brand gets its own Postproxy profile group, and owners connect their accounts by signing in on the platform. Needs a Postproxy key with full account access. Without a key and one of these two, publishing is pretend. |
| `PEXELS_API_KEY`, `PIXABAY_API_KEY` | Stock photos for brands that turn the Stock photos package on. Pexels is asked first. Without either, no stock photos are found. |
| `REEL_RUNNER` | `local` renders reels on this machine with ffmpeg; `pretend` shows a countdown instead. Left out: local when ffmpeg is installed, pretend in production. |
| `GEN8R_DEV_TOOLS` | `on` shows the Mock panel and the step counts in a production build. Off by default there. |
| `CRON_SECRET` | Turns on the two scheduled jobs. The host's scheduler calls `/api/v1/jobs/post-due` every minute and `/api/v1/jobs/make-due` about once an hour, each with `Authorization: Bearer <CRON_SECRET>`. Without it both routes answer 404: approved posts wait and no new sets are made. |

### Scheduled posting

Approving a post gives it a time: one post a day at 9 am in the owner's time
zone, on days nothing else goes out. The owner can move it on Home. A post goes
out when the scheduler next calls the job route after its time, so a call every
minute means up to a minute late. Any scheduler that can send a
request with a header will do:

```sh
curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/v1/jobs/post-due
```

In production that caller is Google Cloud Scheduler, the same platform that
renders reels, calling the app every minute. Locally, "Post what is due" in
the Mock panel does the same thing once.

### New sets on the owner's rhythm

A paying brand gets a new set on its rhythm: a few times a week (every 3
days), weekly or every two weeks, counted from its last set. The set is about
what the owner said they want to promote next, on Home. A brand with posts
still waiting for the owner's yes gets nothing new until they are dealt with.
Cloud Scheduler calls `/api/v1/jobs/make-due` about once an hour. Locally, "Make
what is due" in the Mock panel does the same, and "Make what is due in 2
weeks" asks as if two weeks had passed.

When a set is ready, the owner gets an email with how their best recent post
did and a link to review it. They can turn these emails off in the same card on
Home, or with the stop link in any of them, which needs no sign-in and turns
off nothing else. Mail apps that offer one-click unsubscribe post to
`/api/v1/stop-emails` directly. Locally the email lands in `.data/outbox`, with
an `.html` copy to open in a browser.

Behind a proxy, set `X-Real-IP` to the visitor's address and overwrite any
value the visitor sent. The sign-in limits count requests by that address.

The pretend engine's settings (the Mock panel) are kept in memory, so on a
host that runs several copies of the app they may not stick.
