# Just Audit — Next.js + Payload CMS

Stack: Next.js 15 (App Router) · Payload CMS 3 (embedded) · PostgreSQL · next-intl (`/ru`, `/kz`, `/en`) · Tailwind + shadcn/ui · Docker behind the system nginx on the Hoster.kz VPS · Cloudflare (DNS/CDN + R2 for media) · Resend (mail)

## Project layout

```
src/
├── app/
│   ├── (frontend)/
│   │   └── [locale]/
│   │       ├── layout.tsx          ← wraps pages, renders <Navbar />
│   │       ├── page.tsx            ← homepage (sections w/ ids: #about, #services, etc.)
│   │       └── team/
│   │           └── page.tsx
│   ├── (payload)/                  ← don't touch, Payload-generated
│   └── data/                       ← whatever this currently is (Payload seed data?) — leaving alone
├── components/
│   ├── layout/
│   │   └── navbar.tsx              ← move from root components/layout/
│   └── ui/                         ← from shadcn init
├── data/
│   └── navigation.ts                ← new, kept separate from app/data to avoid clashing
├── i18n/
│   ├── request.ts                   ← next-intl server config
│   └── navigation.ts                 ← exports Link, usePathname, etc. (used by navbar.tsx)
├── lib/
│   └── utils.ts                     ← from shadcn init
├── messages/
│   ├── ru.json                       ← move from root messages/
│   └── kz.json
├── middleware.ts                     ← already exists, needs updating (see below)
├── collections/
├── globals/
└── payload.config.ts
```

Two route groups, two root layouts: `(frontend)` renders the public, localized
site; `(payload)` renders the CMS admin panel and API at `/admin` and `/api/*`
with no locale prefix. The middleware matcher explicitly skips `admin` and
`api` so Payload isn't pulled into locale routing.

## Local development

```bash
pnpm install
pnpm approve-builds   # for sharp / esbuild native binaries, same as the old Nuxt setup
cp .env.example .env  # fill in PAYLOAD_SECRET and DATABASE_URI

# Postgres + Redis + the Upstash-compatible REST shim, bound to 127.0.0.1
docker compose -f docker-compose.dev.yml up -d
pnpm dev
```

First run: visit `http://localhost:3000/admin` to create the first admin user.
Then add Services / TeamMembers / Certificates content — the homepage at
`/ru` and `/kz` reads them live via Payload's local API (no extra HTTP hop,
since Payload runs inside the same Next.js process).

After changing any collection/global field shape:

```bash
pnpm generate:types       # updates src/payload-types.ts
pnpm generate:importmap   # regenerates admin import map after adding custom admin components
```

## Production deploy (Hoster.kz VPS `cloud-001`)

**The VPS is shared.** It already runs the company Nextcloud
(`cloud.justaudit.kz`, ~30 GB of user data) and OnlyOffice
(`office.justaudit.kz`) behind the system nginx, with MySQL, PHP-FPM, a system
`redis-server` on 6379, docker, ufw and certbot already configured. Everything
here is additive: the app binds `127.0.0.1:3000` and nginx proxies to it.
Nothing in this repo touches :80/:443, ufw, sshd, or the other two vhosts.

```
nginx :80/:443 ─┬─ cloud.justaudit.kz   → Nextcloud      (not ours)
                ├─ office.justaudit.kz  → OnlyOffice     (not ours)
                └─ www.justaudit.kz     → 127.0.0.1:3000
                                            └─ app (Next.js + Payload)
                                                 ├─▶ postgres  127.0.0.1:5432
                                                 └─▶ srh ─▶ redis (compose net)
```

Server layout:

```
/opt/justaudit/
├── .env                 ← secrets, never in git
├── docker-compose.yml   ← copied from the repo by scripts/deploy.sh
└── app/                 ← working tree, rsynced by CI, build context
```

**The image is built on the VPS, not in CI.** `next build` prerenders
`/sitemap.xml` and the content pages through Payload's local API, so it needs a
reachable, populated database — a GitHub runner has none. `scripts/deploy.sh`
builds with `--network=host` against the Postgres container on `127.0.0.1` and
passes `PAYLOAD_SECRET` / `DATABASE_URI` as BuildKit secrets, so neither value
is baked into a layer.

### First-time setup

```bash
rsync -az --exclude .git --exclude node_modules --exclude .next \
  ./ deploy@<vps-ip>:/opt/justaudit/app/
scp .env deploy@<vps-ip>:/opt/justaudit/.env        # from .env.example
ssh deploy@<vps-ip> 'cd /opt/justaudit/app && sudo ./scripts/server-prepare.sh'
```

`server-prepare.sh` checks the prerequisites, creates `/opt/justaudit`, installs
`deploy/nginx/justaudit.kz.conf` as the `justaudit` vhost, runs
`certbot --nginx` for `justaudit.kz` + `www.justaudit.kz`, and adds a nightly
`pg_dump`. It refuses to overwrite an existing vhost or certificate.

Certbot's HTTP-01 challenge needs port 80 to reach this server, so issue the
certificate **before** switching Cloudflare to the orange cloud.

Repository secrets for the workflow: `SSH_HOST`, `SSH_USER`, `SSH_KEY`, and
optionally `SSH_PORT`.

### Moving the database off Neon

Run this on the VPS *before* the first build — the build reads content out of it.

```bash
export NEON_URI='postgres://...neon.tech/...?sslmode=require'
./scripts/migrate-db.sh check     # server version + size + row counts
./scripts/migrate-db.sh dump      # backup/neon.dump, pg_dump runs in a matching image
./scripts/migrate-db.sh restore   # into the compose postgres, repeatable
./scripts/migrate-db.sh verify    # compare row counts on both sides
```

`POSTGRES_TAG` in `.env` must be >= Neon's major version (`check` prints it).
The restore is `--clean --if-exists`, so replay it after a second dump to pick
up content edited during the cutover window — then redeploy so the prerendered
pages match.

### Day-to-day deploys

Push to `main`: CI typechecks, rsyncs the tree to `/opt/justaudit/app`, and runs
`scripts/deploy.sh <sha>` over SSH, which builds, releases and waits for the
healthcheck. By hand:

```bash
ssh deploy@<vps-ip> 'cd /opt/justaudit/app && ./scripts/deploy.sh'
```

Rolling back is picking an older image — they are kept as `justaudit-app:<sha>`:

```bash
APP_IMAGE=justaudit-app:<old-sha> docker compose -f /opt/justaudit/docker-compose.yml up -d app
```

Builds run on the production box, so they compete with Nextcloud for CPU. Eight
cores and 16 GB leave plenty of headroom, but avoid deploying during a busy
working hour if you can help it.

**TLS and Cloudflare:** certificates are issued by the certbot that already
serves the other two vhosts, and renew with it. If you later turn on the
orange-cloud proxy, set SSL/TLS mode to "Full (strict)" — the Let's Encrypt
certificate on the origin stays valid behind it.

**Uploads** live in Cloudflare R2 (`USE_R2_STORAGE=true` plus the `R2_*` vars),
so the VPS disk holds nothing but Postgres and logs. To fall back to local
disk, unset `USE_R2_STORAGE`, add a `uploads:/app/uploads` volume and copy the
bucket over with `rclone copy r2:<bucket> ./uploads`.

**Rate limiting** uses `serverless-redis-http` in front of a Redis container on
the compose network — deliberately separate from the host's `redis-server`,
which belongs to Nextcloud. `src/lib/rate-limit.ts` keeps using
`@upstash/ratelimit` unchanged, pointed at `http://srh:80` by compose.

**Caches:** `.next/cache` is a named volume. Without it every redeploy drops the
ISR pages and the whole `next/image` cache, and the first visitors after a
deploy pay for a full re-render.

## Translations

`messages/ru.json` and `messages/kz.json` hold UI chrome strings (nav, CTAs,
footer). Content fields (service descriptions, team bios, hero text) are
localized directly in Payload via the `localized: true` field flag — editors
fill in both `ru` and `kz` versions per record in the admin panel, no
redeploy needed.

## What's stubbed vs. what's real

- Postgres, Payload config, all five collections + the SiteSettings global,
  the admin panel wiring, and the REST/GraphQL routes are fully wired.
- The homepage (`(frontend)/[locale]/page.tsx`) is a minimal placeholder
  that proves the data flow (Payload → Next.js → rendered page) — swap in
  the real Hero/About/Team/Approach/WhyUs/Contact sections from the Figma
  design next.
- shadcn/ui isn't pre-installed with components yet — run
  `npx shadcn@latest add button card` etc. as you build sections;
  `components.json` is already configured to drop them into `src/components/ui`.
