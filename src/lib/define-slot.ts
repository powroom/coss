interface Watcher {
  selector: string;
  attach: (el: HTMLElement) => void;
  seen: WeakSet<Element>;
}

const watchers: Watcher[] = [];
const awaited = new Set<string>();
let observer: MutationObserver | undefined;
let revisit = false;

// Runs `list` on `root` and everything in it, open shadow roots included.
function visit(root: ParentNode, list: Watcher[]): void {
  const elements = [...root.querySelectorAll("*")];
  if (root instanceof Element) elements.unshift(root);
  for (const { selector, attach, seen } of list) {
    for (const el of elements) {
      if (el instanceof HTMLElement && !seen.has(el) && el.matches(selector)) {
        seen.add(el);
        attach(el);
      }
    }
  }
  for (const el of elements) {
    if (el.shadowRoot) watchRoot(el.shadowRoot, list);
    else if (el.localName.includes("-") && !el.matches(":defined"))
      awaitDefinition(el.localName);
  }
}

function watchRoot(root: Document | ShadowRoot, list: Watcher[]): void {
  observer?.observe(root, { childList: true, subtree: true });
  visit(root, list);
}

// An element can get its shadow root once it is defined, and no record tells of it. Tags that are
// defined in one step share one visit.
function awaitDefinition(tag: string): void {
  if (awaited.has(tag)) return;
  awaited.add(tag);
  void customElements.whenDefined(tag).then(() => {
    if (revisit) return;
    revisit = true;
    queueMicrotask(() => {
      revisit = false;
      visit(document, watchers);
    });
  });
}

// Calls `attach` once for each element that matches `selector`, anywhere in the page and in open
// shadow roots, now or when it is added. Used to add behaviour to UI SDK elements, which cannot be
// subclassed here because UI SDK defines them. One observer serves every caller and looks only at
// what was added, so a page pays nothing for its other changes.
export function watchRoots<Tag extends keyof HTMLElementTagNameMap>(
  selector: Tag,
  attach: (el: HTMLElementTagNameMap[Tag]) => void,
): void;
export function watchRoots(
  selector: string,
  attach: (el: HTMLElement) => void,
): void;
export function watchRoots(
  selector: string,
  attach: (el: HTMLElement) => void,
): void {
  if (
    typeof MutationObserver === "undefined" ||
    typeof document === "undefined"
  )
    return;
  observer ??= new MutationObserver((records) => {
    for (const { addedNodes } of records) {
      for (const node of addedNodes) {
        if (node instanceof Element && node.isConnected) visit(node, watchers);
      }
    }
  });
  const watcher: Watcher = { attach, seen: new WeakSet(), selector };
  watchers.push(watcher);
  watchRoot(document, [watcher]);
}

// Base UI removes a closed popup from the page, so it always opens at its top. UI SDK keeps
// it, scrolled as it was left: `scroller` goes back to the top, or as near to it as its
// highlighted item allows. `root` holds the popup, whichever of its parts is the popover.
export function openAtTop(root: HTMLElement, scroller: HTMLElement): void {
  root.addEventListener(
    "beforetoggle",
    ({ newState, target }) => {
      if (newState !== "open" || !(target as Element).contains(scroller))
        return;
      queueMicrotask(() => {
        scroller.scrollTop = 0;
        scroller
          .querySelector("[data-highlighted]")
          ?.scrollIntoView({ block: "nearest" });
      });
    },
    { capture: true },
  );
}

// What an element class extends. A server has no HTMLElement, and importing a component there
// does nothing.
export const BaseElement: typeof HTMLElement =
  typeof HTMLElement === "undefined"
    ? (class {} as typeof HTMLElement)
    : HTMLElement;

// Registers an element once, and only in a browser.
export function defineElement(
  tag: string,
  element: CustomElementConstructor,
): void {
  if (typeof customElements === "undefined" || customElements.get(tag)) return;
  customElements.define(tag, element);
}

// Registers a light DOM element that sets its `data-slot` in connectedCallback,
// so server-rendered markup is styled before the script runs.
export function defineSlot(
  tag: string,
  slot: string,
  attributes: Record<string, string> = {},
): void {
  defineElement(
    tag,
    class extends BaseElement {
      connectedCallback(): void {
        this.setAttribute("data-slot", slot);
        for (const [name, value] of Object.entries(attributes)) {
          if (!this.hasAttribute(name)) this.setAttribute(name, value);
        }
      }
    },
  );
}
