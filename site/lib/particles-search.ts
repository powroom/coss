import { getCategorySortOrder } from "../../meta/registry-categories.ts";
import type { ParticleEntry } from "./doc-data.ts";
import { esc, escAttr } from "./html.ts";
import { icons } from "./icons.ts";
import { scrollArea } from "./ui.ts";

type ItemGroup = { disabled: boolean; items: string[] };

function categoryLabel(category: string): string {
  return category
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

const byOrder = (a: string, b: string): number =>
  getCategorySortOrder(a) - getCategorySortOrder(b);

// Every category a particle has, in display order.
export function particleCategories(particles: ParticleEntry[]): string[] {
  return [
    ...new Set(particles.flatMap((particle) => particle.categories)),
  ].sort(byOrder);
}

// The chosen categories first, then those that still match a particle with
// them, then the rest, which cannot be chosen.
function groupedItems(
  particles: ParticleEntry[],
  selected: string[],
): ItemGroup[] {
  const enabled: string[] = [];
  const disabled: string[] = [];
  for (const category of particleCategories(particles)) {
    const test = [...selected, category];
    const matches =
      selected.includes(category) ||
      particles.some((particle) =>
        test.every((value) => particle.categories.includes(value)),
      );
    (matches ? enabled : disabled).push(category);
  }
  enabled.sort(
    (a, b) => Number(selected.includes(b)) - Number(selected.includes(a)),
  );
  return [
    { disabled: false, items: enabled },
    { disabled: true, items: disabled },
  ].filter((group) => group.items.length > 0);
}

export function searchGroups(
  particles: ParticleEntry[],
  selected: string[],
): string {
  return groupedItems(particles, selected)
    .map((group) => {
      const label = group.disabled ? "No matches" : "Filter particles";
      const items = group.items
        .map(
          (item) =>
            `<ui-combobox-item
              value="${escAttr(item)}"
              label="${escAttr(categoryLabel(item))}"
              ${group.disabled ? " disabled" : ""}
            >
              <ui-combobox-item-indicator></ui-combobox-item-indicator>
              <ui-combobox-item-icon>
                ${icons.label("size-4 shrink-0 opacity-80")}
              </ui-combobox-item-icon>
              <ui-combobox-item-text>
                ${esc(categoryLabel(item))}
              </ui-combobox-item-text>
            </ui-combobox-item>`,
        )
        .join("");
      const separator = group.disabled
        ? '<ui-combobox-separator class="my-2"></ui-combobox-separator>'
        : "";
      return `${separator}
        <ui-combobox-group>
          <ui-combobox-group-label>${label}</ui-combobox-group-label>
          ${items}
        </ui-combobox-group>`;
    })
    .join("");
}

// The gallery's search field. generate-data.mjs binds it for each page of the
// gallery, so it is whole at the first paint.
export function searchField(
  particles: ParticleEntry[],
  selected: string[],
): string {
  const list = `
    <ui-combobox-empty>No filters found.</ui-combobox-empty>
    <ui-combobox-list>${searchGroups(particles, selected)}</ui-combobox-list>
  `;
  return `<ui-combobox
    multiple
    auto-highlight
    aria-label="Filter particles"
    default-value="${escAttr(selected.join(", "))}"
    data-particles-combobox
  >
    <ui-combobox-chips
      class="rounded-xl p-[calc(--spacing(2)-1px)] before:rounded-xl
        **:data-[slot=combobox-start-addon]:[&_svg]:-me-0.5"
    >
      <coss-combobox-start-addon aria-hidden="true">
        ${icons.search("size-5.5 sm:size-5")}
      </coss-combobox-start-addon>
      <ui-combobox-input>
        <input
          autofocus
          aria-label="Search components"
          class="min-w-12 flex-1 border-0 bg-transparent shadow-none
            outline-none ps-2 text-base leading-6 text-foreground sm:text-sm
            sm:leading-5 min-h-8 sm:min-h-7
            [[data-slot=combobox-chip]+&]:ps-0.5"
          data-particles-input
        >
      </ui-combobox-input>
    </ui-combobox-chips>
    <ui-combobox-content hidden>
      ${scrollArea(list, undefined, " data-overscroll-contain data-scrollbar-gutter data-scroll-fade")}
    </ui-combobox-content>
    <template>
      <ui-combobox-chip>
        ${icons.label("-order-1 me-1.5 opacity-80")}
        <ui-combobox-chip-remove>
          <button type="button">${icons.x()}</button>
        </ui-combobox-chip-remove>
      </ui-combobox-chip>
    </template>
  </ui-combobox>`;
}
