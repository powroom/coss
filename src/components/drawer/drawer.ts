import "@ui-sdk/web/drawer";
import "@ui-sdk/web/checkbox";
import "@ui-sdk/web/radio";
import "./theme.css";
import "./scroll-area";
import "./drawer.css";
import {
  BaseElement,
  defineElement,
  defineSlot,
  watchRoots,
} from "./define-slot";

defineSlot("coss-drawer-header", "drawer-header");
defineSlot("coss-drawer-footer", "drawer-footer");
defineSlot("coss-drawer-panel", "drawer-panel");
defineSlot("coss-drawer-bar", "drawer-bar", { "aria-hidden": "true" });
defineSlot("coss-drawer-menu-separator", "drawer-menu-separator");
defineSlot("coss-drawer-menu-group", "drawer-menu-group");
defineSlot("coss-drawer-menu-group-label", "drawer-menu-group-label");

// Base UI moves the focus to the drawer itself when it opens, UI SDK to its
// first control. Mirror coss unless the markup sets initial-focus.
watchRoots("ui-drawer-content", (el) => {
  if (!el.hasAttribute("initial-focus"))
    el.setAttribute("initial-focus", "content");
});

type DrawerElement = HTMLElement & { open: boolean };

const drawerOf = (content: Element): DrawerElement | null =>
  content.closest("ui-drawer");
const contentBehind = (content: Element): HTMLElement | null =>
  drawerOf(content)?.parentElement?.closest("ui-drawer-content") ?? null;

// A bottom or top drawer behind others shows its far edge just past the one in front, whatever
// their heights are: drawer.css moves it by the difference. Its size stays, as UI SDK measures
// it to move the drawer and to count the stack.
watchRoots("ui-drawer-content", (content) => {
  const drawer = drawerOf(content);
  const behind: HTMLElement[] = [];
  for (let el = contentBehind(content); el; el = contentBehind(el))
    behind.push(el);
  const root = behind.at(-1);
  if (!drawer || !root) return;

  const update = (): void => {
    const contents = [
      root,
      ...root.querySelectorAll<HTMLElement>("ui-drawer-content"),
    ];
    const stack = contents.filter((el) => drawerOf(el)?.open);
    const front = stack.pop();
    if (!front) return;
    front.style.removeProperty("--drawer-shift");
    for (const el of stack) {
      el.style.setProperty(
        "--drawer-shift",
        `${front.offsetHeight - el.offsetHeight}px`,
      );
    }
  };
  const resized = new ResizeObserver(update);

  drawer.addEventListener("openchange", () => {
    queueMicrotask(() => {
      update();
      if (drawer.open)
        for (const el of [content, ...behind]) resized.observe(el);
      else resized.disconnect();
    });
  });
});

// An edge strip that opens the drawer by swiping, as Base UI's SwipeArea
// does for coss. `data-position` follows the drawer's side; a swipe toward
// the opening direction past the threshold opens the drawer.
const SWIPE_OPEN_THRESHOLD = 32;

class DrawerSwipeAreaElement extends BaseElement {
  static observedAttributes = ["data-position"] as const;

  #drawer: DrawerElement | null = null;
  #start: { x: number; y: number; id: number } | null = null;

  connectedCallback(): void {
    if (!this.hasAttribute("data-slot"))
      this.setAttribute("data-slot", "drawer-swipe-area");
    this.#drawer = this.closest<DrawerElement>("ui-drawer");
    this.#syncPosition();
    this.#syncOpen();
    this.addEventListener("pointerdown", this.#onDown);
    this.#drawer?.addEventListener("openchange", this.#onOpenChange);
  }

  disconnectedCallback(): void {
    this.removeEventListener("pointerdown", this.#onDown);
    this.#drawer?.removeEventListener("openchange", this.#onOpenChange);
    this.#endSwipe();
    this.#drawer = null;
  }

  attributeChangedCallback(): void {
    this.#syncDirection();
  }

  #onOpenChange = (event: Event): void => {
    this.#syncOpen((event as CustomEvent<{ value: boolean }>).detail?.value);
  };

  #syncOpen(value?: boolean): void {
    const open = value ?? Boolean(this.#drawer?.open);
    this.toggleAttribute("data-open", open);
    this.toggleAttribute("data-closed", !open);
  }

  #position(): string {
    const authored = this.getAttribute("data-position");
    if (authored) return authored;
    const drawer = this.#drawer;
    const side =
      drawer?.getAttribute("side") ??
      drawer?.querySelector<HTMLElement>('[data-slot="drawer-content"]')
        ?.dataset.side ??
      "bottom";
    if (side !== "start" && side !== "end") return side;
    const rtl =
      this.ownerDocument.defaultView?.getComputedStyle(this).direction ===
      "rtl";
    return (side === "start") === rtl ? "right" : "left";
  }

  #syncPosition(): void {
    this.setAttribute("data-position", this.#position());
    this.#syncDirection();
  }

  #syncDirection(): void {
    const position = this.getAttribute("data-position") ?? this.#position();
    const opening: Record<string, string> = {
      bottom: "up",
      top: "down",
      left: "right",
      right: "left",
    };
    this.setAttribute("data-swipe-direction", opening[position] ?? "up");
  }

  #openingDelta(event: PointerEvent): number {
    if (!this.#start) return 0;
    const dx = event.clientX - this.#start.x;
    const dy = event.clientY - this.#start.y;
    switch (this.getAttribute("data-swipe-direction")) {
      case "right":
        return dx;
      case "left":
        return -dx;
      case "down":
        return dy;
      default:
        return -dy;
    }
  }

  #onDown = (event: PointerEvent): void => {
    if (!event.isPrimary || this.hasAttribute("disabled") || this.#drawer?.open)
      return;
    if (event.pointerType === "mouse" && event.button > 0) return;
    this.#start = { x: event.clientX, y: event.clientY, id: event.pointerId };
    const doc = this.ownerDocument;
    doc.addEventListener("pointermove", this.#onMove, true);
    doc.addEventListener("pointerup", this.#onUp, true);
    doc.addEventListener("pointercancel", this.#onUp, true);
  };

  #onMove = (event: PointerEvent): void => {
    if (!this.#start || event.pointerId !== this.#start.id) return;
    const delta = this.#openingDelta(event);
    this.toggleAttribute("data-swiping", delta > 4);
    if (delta >= SWIPE_OPEN_THRESHOLD && this.#drawer && !this.#drawer.open) {
      this.#drawer.open = true;
      this.#syncOpen();
      this.#endSwipe();
    }
  };

  #onUp = (event: PointerEvent): void => {
    if (this.#start && event.pointerId === this.#start.id) this.#endSwipe();
  };

  #endSwipe(): void {
    this.#start = null;
    this.removeAttribute("data-swiping");
    const doc = this.ownerDocument;
    doc.removeEventListener("pointermove", this.#onMove, true);
    doc.removeEventListener("pointerup", this.#onUp, true);
    doc.removeEventListener("pointercancel", this.#onUp, true);
  }
}

defineElement("coss-drawer-swipe-area", DrawerSwipeAreaElement);
