import { blueprint, artwork } from "./blueprint.ts";
import {
  pageHeaderDescription,
  pageHero,
  sectionCorners,
  siteFooterFull,
} from "./chrome.ts";
import { cssVariantSwitch } from "./components.ts";

// A page filtered by one category comes with its cards (src/particles.njk).
// The cards of any other filter load after the first paint. Until then the
// footer stays out of view, so it does not jump down when they appear.
const KEEP_FOOTER_BELOW = `<script>
  if (new URLSearchParams(location.search).get("tags"))
    document.currentScript.previousElementSibling.classList.add("min-h-svh");
</script>`;

export function particlesDescription(count: number): string {
  return [
    `Explore ${count} ready-to-use UI patterns built from coss-wc components.`,
    "Copy the markup, customize the details, and make them part of your product.",
  ].join(" ");
}

export function particlesPage(options: {
  particleCount: number;
  siteUrl: string;
  search: string;
  cards: string;
}): string {
  const art = artwork();
  const description = pageHeaderDescription(
    particlesDescription(options.particleCount),
    "text-pretty",
  );
  const hero = pageHero({
    heading: "Build more with Particles.",
    content: `${description}
      <div class="mt-2 min-h-12 w-full sm:min-h-11" data-particles-search>
        <div class="w-full max-w-xl">${options.search}</div>
      </div>
      ${cssVariantSwitch()}`,
    drawing: blueprint(art.particlesBlueprint, "/data/blueprints/particles"),
  });
  const config = JSON.stringify({ url: options.siteUrl });
  return `<script type="application/json" id="site-config">${config}</script>
  ${hero}
  <div
    class="relative flex-1 before:absolute before:inset-x-0 before:top-0
      before:h-px before:bg-border/64"
  >
    ${sectionCorners()}
    <div class="container w-full pt-8 md:pt-12" data-particles-display>${options.cards}</div>
    ${options.cards ? "" : KEEP_FOOTER_BELOW}
  </div>
  ${siteFooterFull()}
  <ui-drawer side="right" data-particle-drawer>
    <ui-drawer-backdrop hidden></ui-drawer-backdrop>
    <ui-drawer-content data-variant="straight" hidden class="max-w-4xl">
      <coss-drawer-bar></coss-drawer-bar>
      <div class="flex flex-1 flex-col overflow-hidden p-6" data-particle-drawer-body></div>
    </ui-drawer-content>
  </ui-drawer>`;
}
