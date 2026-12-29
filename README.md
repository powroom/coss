# coss-wc

The [coss ui](https://coss.com/ui) components as light DOM web components, for any frontend: plain HTML, Vue, Svelte, Angular, Astro or React. Behaviour comes from [UI SDK](https://github.com/vercel-labs/ui) (`@ui-sdk/web`); the coss look ships as plain CSS, compiled from the coss Tailwind classes at build time. Your project needs no Tailwind and no React.

## Install with shadcn

Add the registry to your project once, then add components by name:

```bash
bunx shadcn@latest registry add @coss-wc=https://coss.pow.quest/r/{name}.json
bunx shadcn@latest add @coss-wc/button @coss-wc/dialog
```

Each component installs into `<your ui folder>/coss/` as a `.ts` entry and a `.css` file, together with `theme.css` and the `@ui-sdk/web` and `@ui-sdk/core` packages. Import the entry once, from your app's browser code:

```ts
import "@/components/ui/coss/dialog";
```

The entries import their CSS, so they need a bundler that handles CSS imports (Vite, Next.js, webpack, Rspack, Parcel). Projects with `"tsx": false` get `.js` entries.

## Use

Write the markup. UI SDK parts carry the behaviour and the ARIA; `coss-*` elements carry the static parts; `data-variant` and `data-size` pick a look.

```html
<ui-dialog>
  <ui-dialog-trigger>
    <ui-button>
      <button data-variant="outline">Edit profile</button>
    </ui-button>
  </ui-dialog-trigger>
  <ui-dialog-backdrop hidden></ui-dialog-backdrop>
  <ui-dialog-viewport hidden>
    <ui-dialog-content>
      <coss-dialog-header>
        <ui-dialog-title>Edit profile</ui-dialog-title>
        <ui-dialog-description>Save when you are done.</ui-dialog-description>
      </coss-dialog-header>
      <coss-dialog-footer>
        <ui-dialog-close>
          <ui-button>
            <button data-variant="ghost">Cancel</button>
          </ui-button>
        </ui-dialog-close>
        <ui-button>
          <button>Save</button>
        </ui-button>
      </coss-dialog-footer>
    </ui-dialog-content>
  </ui-dialog-viewport>
</ui-dialog>
```

Dark mode follows a `dark` class on any ancestor, as in coss. The theme is the coss tokens as CSS variables (`--background`, `--primary`, `--radius`, ...); set them on `:root` and `.dark` to change it.

## Cascade layers

Every style sits in `@layer coss.theme`, `coss.base` and `coss.components`, after UI SDK's `ui-sdk` layer. Your own unlayered CSS always wins. In a Tailwind project, put coss between Tailwind's base and its utilities, so preflight does not reset the components and a utility class still overrides them. `bunx shadcn@latest add @coss-wc/tailwind` adds the coss tokens as Tailwind theme values, which the examples with Tailwind classes need. The top of your global stylesheet:

```css
@layer ui-sdk, theme, base, coss, components, utilities;

@import "tailwindcss";
@import "../components/ui/coss/tailwind.css";
```

## Develop

```bash
bun install
COSS_WC_URL=<docs site URL> bun run build   # compile CSS, write registry.json, run shadcn build into public/r
bun run typecheck  # build the entries, then type-check them
bun run format     # format the code (Oxfmt) and the markup (scripts/format-markup.mjs)
bun run lint       # check that format, then lint the docs site
```

The tools come with [Vite+](https://viteplus.dev), set up in `vite.config.ts`. Bun installs the packages and runs the scripts. Node has to be there too (`.node-version`): the command line tools the scripts call, such as `vp`, `eleventy` and `cf`, run on it, and `cf` refuses Bun.

[CONVENTIONS.md](./CONVENTIONS.md) says how to write a component in this repo. [NOTICE.md](./NOTICE.md) credits coss, UI SDK, Tailwind CSS, Lucide and the fonts and icons of the docs site.

## The docs site

`site/` is the documentation site: a static Eleventy site that server-renders every page to HTML at build time. It is served at the site root. Content is the MDX in `site/src/content/docs/` (titles, descriptions and links in the frontmatter of each file), rendered from the templates in `site/src/` with the component map in `site/lib/mdx-components.ts`. The site chrome renders from `site/lib/`, the browser code lives in `site/client/`, and the blueprint artwork and category thumbnails are plain HTML files in `site/assets/art/`. The web component inputs (built entries, particle markup and scripts) are read from this repository's `registry/coss/`, `public/r/` and `particles/` and generated into `site/generated/` by the site build.

Every page is whole at its first paint, and its scripts start after that. The markup already has the state UI SDK starts from: `site/scripts/prebind.mjs` binds the previews and the gallery's search field at build time, and `site/lib/tabs.ts` writes the site's own tabs. A page with previews runs one module, generated into `site/generated/pages/`, so all of its elements are defined in one step and no frame shows some of them without the others. The inline scripts in `site/src/_includes/` apply what the browser keeps: the theme, the chosen tabs and the sidebar's position. The gallery has a built page for each category, which `site/worker.ts` serves for `/particles?tags=<category>`. Browsers with speculation rules prepare the next page while the pointer rests on its link.

The site URL comes from one environment variable, `COSS_WC_URL`, the same value the root build uses: the root build bakes it into the registry URLs in `public/r/`, and the site build bakes it into canonical links, the share picture's address, `sitemap.xml` and the copy-registry command. There is no fallback; the build fails without it.

Build the root first, then the site. One `bun install` at the root installs both packages (Bun workspaces):

```bash
COSS_WC_URL=http://localhost:4350 bun run build        # this repository: registry into public/r
COSS_WC_URL=http://localhost:4350 bun run site:build   # generated data, client bundle and styles, the pages into site/_site, then the Worker
bun run site:preview --port 4350 --strictPort          # serve the built site and its Worker as Cloudflare does
bun run --filter site typecheck                        # site types
```

## Deploy

The site runs on Cloudflare Workers as static files plus a small Worker for `/particles`, both described in `site/cloudflare.config.ts`. The registry is served from the same site, under `/r/`. Sign in once with `bunx cf auth login` in `site/`, then, from the root:

```bash
COSS_WC_URL=https://coss.pow.quest bun run deploy   # both builds, then cf deploy
```

`deploy` always builds first, because the address is part of the built files. `bunx cf deploy --prebuilt --dry-run` in `site/` checks a finished build without deploying it. To move the site, change `domains` in `site/cloudflare.config.ts`, the registry URL above and in `get-started.mdx`, and the value of `COSS_WC_URL`. The deploy creates the DNS record of the custom domain, so the domain has to be a zone in the same Cloudflare account. Workers Builds is connected to this repository, so every push to `main` deploys the site; `.node-version` and `packageManager` set its Node and Bun versions.

## Repository layout

The repo is a component library plus its docs site.

- `src/` holds the library: `src/components/<name>/` entries and styles, `src/styles/` theme tokens, `src/lib/` shared helpers.
- `particles/` holds the installable example markup and mount scripts.
- `meta/` holds the particle and category metadata the builds read.
- `scripts/` holds the library build (CSS compilation, `registry.json` and the shadcn registry in `public/r/`) and the markup formatter. The built files land in `registry/coss/`.
- `site/` holds the docs site. `site/src/` holds the Eleventy templates, pages and MDX content. `site/client/` holds the browser entries. `site/lib/` holds build-time rendering and the doc data types. `site/styles/` holds the site stylesheet. `site/assets/` holds the fonts, the blueprint artwork source files, the site's icons (`favicon.ico` and `apple-touch-icon.png` are pictures of `icon.svg`) and the picture a shared link shows (`social-image.png`, taken from `social-image.html`). `site/scripts/` holds the site build. `site/worker.ts` picks the gallery page. `site/vite.client.config.ts` bundles the browser code; `site/vite.config.ts` puts the Worker and the pages together. Generated data, the client bundle and compiled CSS land in `site/generated/`, the finished pages in `site/_site/`, and what is deployed in `site/.cloudflare/`.
