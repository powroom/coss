import "@ui-sdk/web/menu";
import "./theme.css";
import "./menu.css";
import { openAtTop, watchRoots } from "./define-slot";

// Base UI keeps a popup 5px from the viewport edges (its Positioner's
// collisionPadding defaults to 5, which coss leaves as is); UI SDK's
// default is 8. Mirror coss unless the markup sets collision-padding.
watchRoots("ui-menu-sub-content", (el) => {
  if (!el.hasAttribute("collision-padding"))
    el.setAttribute("collision-padding", "5");
  openAtTop(el, el);
});

// coss's MenuPopup and ContextMenuPopup default align to "center" (the
// menu centered on its trigger, a context menu centered on the pointer);
// UI SDK's menu content defaults to "start". Mirror coss's default unless
// the markup sets align. Submenus are ui-menu-sub-content and keep the
// SDK's start alignment, as coss's MenuSubPopup does.
watchRoots("ui-menu-content", (el) => {
  if (!el.hasAttribute("align")) el.setAttribute("align", "center");
  if (!el.hasAttribute("collision-padding"))
    el.setAttribute("collision-padding", "5");
  openAtTop(el, el);
});

// Base UI's Menu.Trigger opens on hover with `openOnHover`; UI SDK opens only
// submenus that way. A trigger with `open-on-hover` opens its menu here once
// the pointer rests on it for `delay` ms (100). The menu closes `close-delay`
// ms (0) after the pointer leaves the trigger, the popup and the way between
// them. A press on the trigger keeps the menu open until the next press.
interface HoverMenu extends HTMLElement {
  api?: {
    isOpen(): boolean;
    open(options: {
      reason: string;
      event: Event;
      focus: string;
    }): Promise<unknown>;
    close(options: { reason: string; event: Event }): boolean;
  };
}

interface Point {
  x: number;
  y: number;
}

// Whether `at` is in the gap between the trigger and the popup, or in the
// triangle from where the pointer left the trigger to the popup's near edge.
function onTheWay(
  at: Point,
  from: Point,
  button: DOMRect,
  popup: DOMRect,
  side: string,
): "gap" | "triangle" | null {
  const vertical = side === "top" || side === "bottom";
  const [along, across] = vertical
    ? (["y", "x"] as const)
    : (["x", "y"] as const);
  const [start, end] = vertical
    ? (["left", "right"] as const)
    : (["top", "bottom"] as const);
  const before = side === "top" || side === "left";
  const near =
    popup[before ? (vertical ? "bottom" : "right") : vertical ? "top" : "left"];
  const edge =
    button[
      before ? (vertical ? "top" : "left") : vertical ? "bottom" : "right"
    ];

  const crossing = (at[along] - edge) / (near - edge);
  const shared = [
    Math.max(button[start], popup[start]),
    Math.min(button[end], popup[end]),
  ];
  if (
    crossing >= 0 &&
    crossing <= 1 &&
    at[across] >= shared[0] &&
    at[across] <= shared[1]
  )
    return "gap";

  const progress = (at[along] - from[along]) / (near - from[along]);
  const reach = (corner: number): number =>
    from[across] + (corner - from[across]) * progress;
  const inside =
    progress >= 0 &&
    progress <= 1 &&
    at[across] >= reach(popup[start]) &&
    at[across] <= reach(popup[end]);
  return inside ? "triangle" : null;
}

watchRoots("ui-menu-trigger", (trigger) => {
  const menu = trigger.closest<HoverMenu>("ui-menu");
  if (!menu) return;
  const page = trigger.ownerDocument;
  const milliseconds = (name: string, fallback: number): number =>
    Number(trigger.getAttribute(name) ?? fallback);
  let timer: number | undefined;
  // Where the pointer left the trigger, until it reaches the popup.
  let from: Point | undefined;

  const cancel = (): void => {
    window.clearTimeout(timer);
    timer = undefined;
  };
  const wait = (ms: number, then: () => void): void => {
    cancel();
    timer = window.setTimeout(then, ms);
  };

  const follow = (event: PointerEvent): void => {
    const button = trigger.firstElementChild;
    const popup = menu.querySelector<HTMLElement>("ui-menu-content");
    if (!button || !popup) return;
    const path = event.composedPath();
    const close = (): void =>
      void menu.api?.close({ reason: "trigger-hover", event });
    if (path.includes(trigger)) {
      from = { x: event.clientX, y: event.clientY };
      return cancel();
    }
    if (path.includes(popup)) {
      from = undefined;
      return cancel();
    }
    if (popup.querySelector("ui-menu-sub-content[data-open]")) return cancel();
    const way =
      from &&
      onTheWay(
        event,
        from,
        button.getBoundingClientRect(),
        popup.getBoundingClientRect(),
        popup.dataset.side ?? "bottom",
      );
    if (way === "gap") return cancel();
    // A pointer that stops on its way, for as long as Base UI waits, isn't coming.
    if (way === "triangle")
      return wait(40 + milliseconds("close-delay", 0), close);
    if (timer === undefined) wait(milliseconds("close-delay", 0), close);
  };
  const unfollow = (): void => {
    page.removeEventListener("pointermove", follow);
    page.documentElement.removeEventListener("pointerleave", follow);
  };

  trigger.addEventListener("pointermove", (event) => {
    if (
      event.pointerType === "touch" ||
      !trigger.hasAttribute("open-on-hover") ||
      menu.api?.isOpen()
    )
      return;
    // A resting hand still moves a pixel.
    if (timer !== undefined && event.movementX ** 2 + event.movementY ** 2 < 2)
      return;
    wait(
      milliseconds("delay", 100),
      () =>
        void menu.api?.open({ reason: "trigger-hover", event, focus: "popup" }),
    );
  });
  trigger.addEventListener("pointerleave", () => {
    if (!menu.api?.isOpen()) cancel();
  });
  trigger.addEventListener("pointerdown", () => {
    cancel();
    unfollow();
  });
  menu.addEventListener("openchange", (event) => {
    const { value, reason } = (
      event as CustomEvent<{ value: boolean; reason: string }>
    ).detail;
    cancel();
    unfollow();
    if (!value || reason !== "trigger-hover") return;
    page.addEventListener("pointermove", follow);
    page.documentElement.addEventListener("pointerleave", follow);
  });
});
