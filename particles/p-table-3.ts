import {
  constructTable,
  rowSelectionFeature,
  tableFeatures,
} from "@tanstack/table-core";
import { storeReactivityBindings } from "@tanstack/table-core/store-reactivity-bindings";

const features = tableFeatures({
  coreReactivityFeature: storeReactivityBindings(),
  rowSelectionFeature,
});

export function mount(root: HTMLElement) {
  const body = root.querySelector("tbody");
  const all = root.querySelector("thead")?.querySelector("ui-checkbox");
  if (!body || !all) return;

  // The rows on the page are the data.
  const table = constructTable({ columns: [], data: [...body.rows], features });
  const { rows } = table.getRowModel();

  all.addEventListener("checkedchange", (event) => {
    table.toggleAllRowsSelected(event.detail.value === true);
  });
  for (const row of rows) {
    row.original
      .querySelector("ui-checkbox")
      ?.addEventListener("checkedchange", (event) => {
        row.toggleSelected(event.detail.value === true);
      });
  }

  table.store.subscribe(() => {
    all.checked =
      table.getIsAllRowsSelected() ||
      (table.getIsSomeRowsSelected() && "indeterminate");
    for (const row of rows) {
      const selected = row.getIsSelected();
      const box = row.original.querySelector("ui-checkbox");
      if (box) box.checked = selected;
      if (selected) row.original.dataset.state = "selected";
      else delete row.original.dataset.state;
    }
  });
}
