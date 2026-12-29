import "@ui-sdk/web/toast";
import "@ui-sdk/web/overlays";
import { type Anchor, position, type PositionOptions } from "@ui-sdk/core";
import type {
  Toast,
  ToastContent,
  UiToastRegionElement,
} from "@ui-sdk/web/toast";
import "./theme.css";
import "./button";
import "./toast.css";
import {
  BaseElement,
  defineElement,
  defineSlot,
  watchRoots,
} from "./define-slot";

defineSlot("coss-toast-icon", "toast-icon");
defineSlot("coss-toast-main", "toast-main");
defineSlot("coss-toast-text", "toast-text");

/** The `data` of a toast in a region with `data-anchored`. */
export type AnchoredToastData = PositionOptions & {
  /** What the toast shows beside. */
  anchor: Anchor;
  /** Shows only the title and looks like a tooltip. */
  tooltipStyle?: boolean;
};

type ToastPositioner = HTMLElement & { data?: AnchoredToastData };

// Keeps the toast it's in beside its anchor for as long as that toast is on the page.
defineElement(
  "coss-toast-positioner",
  class extends BaseElement {
    data?: AnchoredToastData;
    #stop?: () => void;

    connectedCallback(): void {
      if (!this.data || !this.parentElement) return;
      const { anchor, ...options } = this.data;
      this.#stop = position(anchor, this.parentElement, {
        align: "center",
        collisionPadding: 5,
        side: "top",
        ...options,
      });
    }

    disconnectedCallback(): void {
      this.#stop?.();
    }
  },
);

/**
 * Runs for each toast when it shows and after every update. If you give a region a
 * `renderToast` of your own, call this one from it.
 */
export function renderToast(toast: Toast<ToastContent>, el: HTMLElement): void {
  // The animation has two names, so each update starts it again.
  if (toast.version > 1) el.dataset.update = toast.version % 2 ? "even" : "odd";

  const data = toast.data as AnchoredToastData | undefined;
  if (!data?.anchor) return;
  el.toggleAttribute("data-tooltip-style", !!data.tooltipStyle);
  el.querySelector("coss-toast-positioner")?.remove();
  // Made in the page's document: a new toast still belongs to its template's, where this element
  // has no behaviour and loses its data when it gets one.
  const positioner: ToastPositioner = document.createElement(
    "coss-toast-positioner",
  );
  positioner.hidden = true;
  positioner.data = data;
  el.append(positioner);
}

watchRoots("ui-toast-region", (el) => {
  const region = el as UiToastRegionElement;
  region.renderToast ??= renderToast;
});
