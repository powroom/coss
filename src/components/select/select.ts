import "@ui-sdk/web/select";
import "./theme.css";
import "./select.css";
import { watchRoots } from "./define-slot";

// Base UI keeps a popup 5px from the viewport edges (its Positioner's
// collisionPadding defaults to 5, which coss leaves as is); UI SDK's
// default is 8. Mirror coss unless the markup sets collision-padding.
watchRoots("ui-select-content", (el) => {
  if (!el.hasAttribute("collision-padding"))
    el.setAttribute("collision-padding", "5");
});

// Base UI's arrow keys stop at the ends of the list, UI SDK's go round. Mirror coss unless
// the markup sets loop.
watchRoots("ui-select", (el) => {
  if (!el.hasAttribute("loop")) el.setAttribute("loop", "false");
});

// The list opens over the trigger as the button goes down, so a quick click ends
// on an item, and the browser sends it to the select around both. UI SDK takes a
// click on the select itself as one on its label, and would move focus out of the
// open list, back to the trigger.
watchRoots("ui-select", (el) => {
  el.addEventListener(
    "click",
    (event) => {
      if (event.target === el && el.hasAttribute("data-open")) {
        event.stopImmediatePropagation();
      }
    },
    { capture: true },
  );
});

// UI SDK scrolls the list to the item it highlights, and highlights none when a touch opens it.
// Base UI shows the selected item then too.
watchRoots("ui-select-content", (el) => {
  el.closest("ui-select")?.addEventListener("openchange", (event) => {
    if (!(event as CustomEvent<{ value: boolean }>).detail.value) return;
    queueMicrotask(() => {
      if (el.querySelector("[data-highlighted]")) return;
      el.querySelector("[data-selected]")?.scrollIntoView({ block: "nearest" });
    });
  });
});

// coss's SelectPopup defaults alignItemWithTrigger to true, so the selected
// item sits over the trigger. Mirror that default unless the markup opts out.
//
// Base UI (which coss builds on) also aligns the selected item's text with
// the trigger's value text. The UI SDK's aligned placement only puts the
// item over the trigger with the popup edge on the trigger edge: its
// alignedAnchor returns x = triggerRect.x and offers no text alignment.
// align-offset is the SDK's documented shift along the trigger, so when the
// list opens we measure both text insets from the live layout and set
// align-offset to their difference, instead of hardcoding a pixel constant
// that would break for other sizes, icons and directions. The last measured
// value is reapplied on the next open so the first placement is already
// right; it is remeasured every open.
//
// The offset is set only when the SDK actually aligned (the selected item
// overlaps the trigger). In its fallback placements (touch, no room, or
// nothing selected) the item sits clear of the trigger and the popup stays
// at the trigger edge, as in coss. An align-offset written in the markup is
// left alone.
watchRoots("ui-select-content", (el) => {
  if (!el.hasAttribute("align-item-with-trigger")) {
    el.setAttribute("align-item-with-trigger", "");
  }
  const root = el.closest("ui-select");
  if (!root) return;
  let applied = false;
  let cached: number | null = null;
  let closed = true;
  const userOffset = () => el.hasAttribute("align-offset") && !applied;
  const enabled = () =>
    el.getAttribute("align-item-with-trigger") !== "false" && !userOffset();
  root.addEventListener("openchange", (event) => {
    const open = (event as CustomEvent<{ value: boolean }>).detail?.value;
    if (!open) {
      closed = true;
      if (applied) {
        el.removeAttribute("align-offset");
        applied = false;
      }
      return;
    }
    closed = false;
    if (!enabled()) return;
    if (cached !== null) {
      el.setAttribute("align-offset", String(cached));
      applied = true;
    }
    // openchange fires before the SDK shows and places the popup (its rect
    // is still 0), but by the microtask after the opening task the attach
    // has run and layout exists. Measuring there sets the offset before
    // the placement loop's first frame, so the first paint is already
    // aligned. Placements that settle later (grouped lists are slower)
    // keep the frame retry below until they align or the popup closes; a
    // touch or no-room fallback never aligns, and the retry stops once
    // that placement holds still, dropping a cached offset applied above.
    let measured = false;
    const measureOnce = (): boolean => {
      const offset = alignedTextOffset(el, root);
      if (offset === "retry") {
        return false;
      }
      if (offset === null) {
        if (applied) {
          el.removeAttribute("align-offset");
          applied = false;
        }
        return true;
      }
      measured = true;
      cached = offset;
      if (el.getAttribute("align-offset") !== String(offset)) {
        el.setAttribute("align-offset", String(offset));
      }
      applied = true;
      return true;
    };
    // Retry each frame while the SDK is still moving the popup. Once
    // its position holds across a frame without aligning, placement
    // has settled into a fallback: stop and drop a cached offset.
    let lastRect: DOMRect | null = null;
    const retry = () => {
      if (closed) return;
      if (measureOnce()) return;
      const rect = el.getBoundingClientRect();
      const settled =
        lastRect !== null &&
        rect.width > 0 &&
        rect.x === lastRect.x &&
        rect.y === lastRect.y &&
        rect.width === lastRect.width &&
        rect.height === lastRect.height;
      if (settled) {
        if (applied && !measured) {
          el.removeAttribute("align-offset");
          applied = false;
        }
        return;
      }
      lastRect = rect;
      requestAnimationFrame(retry);
    };
    queueMicrotask(() => {
      if (closed || !enabled()) return;
      if (el.getBoundingClientRect().width > 0 && measureOnce()) return;
      requestAnimationFrame(retry);
    });
  });
});

// The align-offset that puts the selected item's leading element (its icon
// part, else its text) on the trigger's leading element (the value icon,
// else the value), derived from the two insets. Null when there is no
// selected item to align, "retry" while placement has not settled into
// the aligned position (or at all).
function alignedTextOffset(
  content: HTMLElement,
  root: Element,
): number | null | "retry" {
  const trigger = root.querySelector("ui-select-trigger button");
  const selected = content.querySelector("[data-selected]");
  if (!trigger || !selected) return null;
  const contentRect = content.getBoundingClientRect();
  const triggerRect = trigger.getBoundingClientRect();
  if (!contentRect.width || !triggerRect.width) return "retry";
  const itemRect = selected.getBoundingClientRect();
  if (!itemRect.width) return "retry";
  const aligned =
    itemRect.top < triggerRect.bottom && itemRect.bottom > triggerRect.top;
  if (!aligned) return "retry";
  const itemLead =
    selected.querySelector("ui-select-item-icon") ??
    selected.querySelector("ui-select-item-text") ??
    selected;
  const valueIcon = root.querySelector("ui-select-value-icon");
  const valueLead =
    valueIcon && valueIcon.getBoundingClientRect().width
      ? valueIcon
      : root.querySelector("ui-select-value");
  if (!valueLead) return null;
  const itemLeadRect = itemLead.getBoundingClientRect();
  const valueLeadRect = valueLead.getBoundingClientRect();
  if (!itemLeadRect.width || !valueLeadRect.width) return "retry";
  const rtl = getComputedStyle(content).direction === "rtl";
  const itemInset = rtl
    ? contentRect.right - itemLeadRect.right
    : itemLeadRect.x - contentRect.x;
  const triggerInset = rtl
    ? triggerRect.right - valueLeadRect.right
    : valueLeadRect.x - triggerRect.x;
  return Math.round(triggerInset - itemInset);
}
