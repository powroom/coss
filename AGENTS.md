# coss-wc agents

coss-wc is a component library plus its docs site in one repo. Read [CONVENTIONS.md](./CONVENTIONS.md) before writing a component and [NOTICE.md](./NOTICE.md) for credits.

## Layout

- `src/` is the library source: `src/components/<name>/` entries and styles, `src/styles/` theme tokens, `src/lib/` helpers.
- `particles/` holds installable example markup and mount scripts. `meta/` holds the particle and category metadata.
- `vite.config.ts` sets up formatting and linting for the whole repo.
- `scripts/` builds the library into `registry/coss/`, `registry.json` and `public/r/`. All three are generated; never edit them.
- `site/` is the docs site (a static Eleventy site, Bun workspace `site`). `site/src/` holds templates, pages and the MDX content in `site/src/content/docs/`. `site/client/` holds browser entries, `site/lib/` build-time rendering, `site/styles/` the site stylesheet, `site/assets/` fonts and blueprint artwork source files, `site/scripts/` the site build. `site/cloudflare.config.ts` is what runs on Cloudflare. `site/generated/`, `site/_site/` and `site/.cloudflare/` are generated; never edit them.

## Commands

One `bun install` at the root installs everything (Bun workspaces, one lockfile, `bun.lock`). Run our scripts with `bun`, never `node` or `npm`.

- `bun run build` builds the library. It needs `COSS_WC_URL` set to the docs site URL.
- `bun run typecheck` builds the entries, then type-checks them.
- `bun run format` formats the code (Oxfmt) and the markup (`scripts/format-markup.mjs`).
- `bun run lint` checks that format, then runs the site lint.
- `bun run site:build` builds the docs site into `site/_site/` and, with its Worker, `site/.cloudflare/`. It needs `COSS_WC_URL` and a current root build first.
- `bun run deploy` runs both builds, then deploys the site to Cloudflare Workers. It needs `COSS_WC_URL`. Run it only when asked. A push to `main` deploys too, through Workers Builds.
- `bun run site:preview` serves the built site as Cloudflare does (`--port` to choose the port).

Always build in this order: root build, then site build. The site build reads `registry/coss/` and `public/r/` from the root build and fails without them. Use build plus preview to check the site; do not run dev servers for verification.
