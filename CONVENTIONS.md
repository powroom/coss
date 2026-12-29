# Writing a component

coss-wc builds the coss ui components (`apps/ui/registry/default/ui/*.tsx` in `github.com/cosscom/ui`) as light DOM web components. Behaviour comes from UI SDK (`@ui-sdk/web`), looks come from the coss Tailwind classes compiled at build time into plain CSS. Consumers need no Tailwind and no React.

The components, examples and docs match `cosscom/ui` at commit `30e2d2b` (2026-12-04). To follow a newer coss, read `git log -p 30e2d2b..origin/main -- apps/ui packages/ui` in a clone of it, port what changed, compare with coss.com, and write the new commit here.

Button, card, select and dialog are the reference implementations. Read them before writing anything else.

## Files

Each component lives in `src/components/<name>/`, named after the coss file:

- `<name>.css`: the source styles. It starts with `@reference "../../styles/reference.css";` and wraps every rule in `@layer coss.components { }`.
- `<name>.ts`: the entry a consumer imports. It imports the UI SDK entries the component needs (`import "@ui-sdk/web/select";`), then `./theme.css`, then `./<name>.css`, then registers any `coss-*` elements with `defineSlot` from `./define-slot`. An element with behaviour of its own, such as `<coss-composer>`, extends `BaseElement` and is registered with `defineElement`, both from the same file, so importing it on a server does nothing. Imports of another coss component (`import "./button";`) become registry dependencies automatically.

Relative imports such as `./define-slot` and `./theme.css` point at the installed layout (`registry/coss/`), where every file sits in one folder. Do not change them to `../../lib`.

`bun run build` compiles every CSS file with the Tailwind CLI (`--optimize`), copies the TS files to `registry/coss/`, writes `registry.json` and runs `shadcn build` into `public/r/`. While several people work at once, build only your own components into a folder of your own:

```bash
bun scripts/build.mjs --out <your folder> --only accordion,tabs --no-registry
```

## Which element carries the styles

1. A coss part that a UI SDK part covers is styled by the UI SDK part's `data-slot`. UI SDK writes that attribute itself: on the native element inside a wrapper (`<ui-button><button>` gives the button `data-slot="button"`), or on the custom element when it is the part (`<ui-select-item>`). Read the component's page in `node_modules/@ui-sdk/web/docs/components/` for its composition, its parts' `data-slot` names, state attributes and CSS variables. Never hand-roll a role, a keyboard pattern or a popup that UI SDK ships.
2. A coss part that UI SDK has no part for, and that coss renders as a `div` or `span`, becomes a `coss-<slot>` custom element that sets `data-slot="<slot>"` (`defineSlot("coss-card-title", "card-title")`). Its selector names both: `:is(coss-card-title, [data-slot="card-title"])`, so `<div data-slot="card-title">` works too and server-rendered markup is styled before the script runs. Pass ARIA attributes coss sets as the third argument of `defineSlot` (for example `{ role: "alert" }`).
3. A coss part that coss renders as a semantic native element (`table`, `nav`, `ol`, `li`, `a`, `fieldset`, `legend`, `form`, `kbd`, `label`, headings) stays that native element with a `data-slot` the consumer writes: `<table data-slot="table">`. Do not wrap native semantics in a custom element.
4. Where coss renders its `Button`, `<ui-button>` sits directly around the native button or link, inside any other part: `<ui-dialog-trigger><ui-button><button>`. The native element then has `data-slot="button"`, so a part's own rule for it names the part: `ui-popover-close button`. `disabled` goes on `<ui-button>`. A look that must also apply to an element whose `data-slot` belongs to another part gets a class: `.coss-button`, where coss uses `buttonVariants` (a toast's action, a page link, a label) and inside `<ui-combobox-trigger>`, which only finds a button directly in it. Name it `coss-<coss slot>` and add it to the selector: `:is([data-slot="button"], .coss-button)`. Never set your own `data-slot` on an element a UI SDK part binds; it would overwrite UI SDK's. A button or link that UI SDK has no part for but that a tooltip, menu or collapsible may take as its trigger has only the class: `.coss-sidebar-menu-button`.

Custom elements are `display: inline` by default. When coss renders a part as a `div` and its classes set no `display`, add `block` (see `card-title`).

## Styles

Write the coss class strings in `@apply`, copied verbatim and in the same order, then translate only what has to change:

- cva variants become `data-variant` and `data-size` on the styled element. Write the default as `&:where(:not([data-variant]), [data-variant="default"])` and every other value as `&[data-variant="<value>"]`, so a variant rule always beats the base rule. Same for sizes. A boolean prop that is on by default becomes an opt-out attribute named after the prop (`data-bottom-stick-on-mobile="false"` on dialog content).
- Conditional classes on other props become attributes on the element, named after the prop.
- coss slot names inside selectors (`has-data-[slot=dialog-popup]`, `in-[[data-slot=card]...]`) are renamed to the slot that now carries that part (`dialog-content`).
- Base UI state attributes map to UI SDK's. Most are the same (`data-open`, `data-closed`, `data-starting-style`, `data-ending-style`, `data-highlighted`, `data-selected`, `data-disabled`, `data-pressed`, `data-side`, `data-align`, `data-placeholder`). Check each one against the UI SDK page. Known renames: `data-loading` is `data-pending` on a button; `data-active` is `data-selected` on a tab; Base UI CSS variables such as `--nested-dialogs` become UI SDK's (`--dialog-stack`, with a `0` fallback).
- `disabled:` already matches `:disabled` and `[data-disabled]` (custom variant in `reference.css`).
- A selector that tests a utility class a consumer cannot write (`:not(.border-t)`) is rewritten to the attribute that now means the same (`[data-variant=bare]`, `[data-bordered]`).
- Base UI Positioner and Portal wrappers do not exist: UI SDK content renders in the top layer in place. Merge the Positioner and Popup classes onto the UI SDK content part and drop what only served the wrapper. Keep `m-0`, `h-auto` and similar resets the content needs over the browser's popover styles, and check them in the browser.
- `cn()` in coss drops the earlier of two classes that set the same property. `@apply` and a class list in markup do not, so write only the one that wins.
- `dark:` compiles to `&:is(.dark *)`, which matches no pseudo-element: style `::before` and `::after` with `before:` and `after:` utilities on the element, not inside an `&::after { }` rule.
- JSX props that only set defaults on a Base UI part (`sideOffset = 4`, `alignItemWithTrigger = true`) become attributes in the markup the docs show (`side-offset="4"`, `align-item-with-trigger`). CSS cannot set them.

## What to know when porting from Base UI

- UI SDK events do not bubble: listen on the element, or on a container with `{ capture: true }`. `valuechange`, `openchange` and the like fire before the change is applied: read `event.detail.value`. Setting a property or an attribute fires no event.
- To put another value in place of a proposed one, cancel the event and set yours. When yours is the proposed one, let the event pass: UI SDK drops a write of the same value, and the cancelled change with it (`p-accordion-4.ts`).
- A native `input` listener on a field may run before or after UI SDK's own. Follow `valuechange` and `querychange` instead. To reformat typed text, listen on the component with `{ capture: true }`, which runs before UI SDK reads the field (`p-calendar-25.ts`).
- UI SDK binds elements in the microtasks after they enter the page. A script that replaces or adds markup on a page that is still being bound waits for the next animation frame, which comes after those and before the next paint (`runScript` in `site/client/wc-preview.ts`). Earlier, a list can lose its items and a switch slides into its state.
- `watchRoots` (`define-slot.ts`) adds behaviour to UI SDK elements. It looks at an element once, when it enters the page: match its tag, and read an attribute that can change in the handler (`menu.ts`).
- UI SDK measures an indicator once it runs. `tabs.css` anchors it to the selected tab until then, so server-rendered tabs are right at the first paint, and it slides only once `data-activation-direction` says from where.
- UI SDK keeps the children of an empty message (`ui-command-empty` and the like) out of the page while there are results, so a script finds them only once the change is applied (`p-command-2.ts`).
- UI SDK's `large-step` is ten steps and its `small-step` a tenth of one; Base UI's are 10 and 0.1 whatever the step. An example with another `step` sets them.
- Closed popups stay in the DOM with their state, where Base UI unmounts them. A popup with a scroll area starts at the top through `openAtTop` (`define-slot.ts`).
- A popup is written where its trigger is, so it would take text styles from there. `theme.css` resets them for every part in the top layer.
- A nested dialog or drawer goes inside the content of the one it opens from: UI SDK then keeps one backdrop and counts the stack.
- UI SDK measures a drawer to move it and to count the stack, so nothing here resizes one behind another: `drawer.css` moves it by `--drawer-shift`. With snap points, a `<ui-drawer-outlet>` in the backdrop dims the page on the way up as coss does.
- A popup or backdrop transitions only what it animates (`transition-opacity`, never `transition-all`). The browser changes the text colour of an element when it opens as a popover, and UI SDK takes that running transition for a popup that reopens halfway, so it would appear without fading in.
- A custom element has none of the browser's styles for the element it stands in for. A `<label>` shows the default pointer and the text of a `<button>` cannot be selected, so their counterparts need `cursor-default` and `select-none`.
- Browsers give an open popup `overflow: auto`. A popup that draws a line over its border with `::before` needs `overflow-visible`.
- A `<ui-scroll-area>` needs its `<ui-scroll-area-scrollbar>` parts. Without them the browser draws its own bars, which a headless browser hides, so look with `--hide-scrollbars` off.
- A select with a long list has a `<ui-select-list>` between `<ui-select-scroll-up-arrow>` and `<ui-select-scroll-down-arrow>`. The arrows stand in for the scroll bar.
- An `*-item-text` part holds text only, and every `<ui-select-item>` needs its indicator and text parts.
- A toggle or a segmented control joins the toolbar around it only when the toolbar is defined first, so those modules import `@ui-sdk/web/toolbar` before their own part.
- `<ui-command>` needs `filter="contains"` to search as coss does; UI SDK's default is fuzzy.
- An input that has a border takes a line height as tall as the field, so that selected text is highlighted over the whole line.
- A tooltip or popover trigger always wraps a `<button>` or a link.

## Markup

An element that holds other elements spans several lines, as in coss's JSX, also when it holds only one:

```html
<ui-button>
  <a href="/login">Login</a>
</ui-button>
```

`bun run format` (`scripts/format-markup.mjs`) writes the examples, the html blocks of the docs and the markup in scripts this way, and `bun run lint` checks it. Prettier would join these lines again. A class list or an `@apply` too long for one line continues on the next, indented:

```html
<div
  class="flex min-w-0 flex-1 items-center gap-2 rounded-lg border px-3 py-2
    text-muted-foreground text-sm"
></div>
```

The classes start right after the quote, because `[class^="…"]` rules read the first one. Running text breaks only at a space, and what stands in a `<pre>`, a `<textarea>`, the Composer's text or an element with a class such as `whitespace-pre-wrap` stays as written, because every space counts there. Give a long expression in a template a name first: the formatter leaves a template alone when one of its `${}` spans lines.

## Icons

coss puts lucide icons inside parts. Follow UI SDK's rule: an indicator part draws its icon with a CSS mask when it holds no `<svg>`, and uses the consumer's SVG when it does:

```css
[data-slot="select-item-indicator"]:not(:has(svg))::before {
  @apply size-4.5 shrink-0 bg-current content-[''] [mask:var(--coss-icon-check)_center/contain_no-repeat] sm:size-4;
}
```

The icons are `--coss-icon-*` variables in `src/styles/theme.css`, lucide paths with lucide's stroke settings. Add a lucide icon there when a component needs one. Icons that coss puts in triggers and buttons (chevrons, the dialog's close X) stay SVG in the markup.

## Rules

- Light DOM only. No Shadow DOM, no `adoptedStyleSheets`, no inline styles from script.
- No Tailwind in a consumer's project: everything compiles to CSS in `@layer coss.*`.
- One current way. No second markup style, no compatibility aliases, no fallbacks for markup UI SDK does not support.
- Comments only where the code cannot say it, short and clear.
- Use only coss classes, UI SDK attributes and the variables UI SDK documents. Never guess a UI SDK attribute; read its page or check the element in the browser.
- Every coss part, variant and size gets a rule. When a part cannot be built this way, say so in your report with the reason instead of approximating it.

## Checking a component

1. Build your components into your own folder and make sure the Tailwind CLI prints no warning.
2. Build the docs site (`bun run build`, then `bun run site:build`) and serve it with the site preview on your own port, through `systemd-run --user`, and stop it when you are done. The component page and the particles gallery show every part, variant, size and state.
3. Open it in agent-browser with your own session, use it with the mouse and the keyboard, read the console, and take screenshots: light, dark (`class="dark"` on `<html>`), and a 390 px wide phone view where the layout changes. Compare them with the same component on `https://coss.com/ui/docs/components/<name>`.
4. Close the browser session and stop the preview.
