import "./theme.css";
import "./input";
import "./scroll-area";
import "./separator";
import "./skeleton";
import "./sheet";
import "./sidebar.css";
import { BaseElement, defineElement, defineSlot } from "./define-slot";

defineSlot("coss-sidebar", "sidebar");
defineSlot("coss-sidebar-gap", "sidebar-gap");
defineSlot("coss-sidebar-container", "sidebar-container");
defineSlot("coss-sidebar-inner", "sidebar-inner");
defineSlot("coss-sidebar-header", "sidebar-header");
defineSlot("coss-sidebar-footer", "sidebar-footer");
defineSlot("coss-sidebar-content", "sidebar-content");
defineSlot("coss-sidebar-group", "sidebar-group");
defineSlot("coss-sidebar-group-label", "sidebar-group-label");
defineSlot("coss-sidebar-group-content", "sidebar-group-content");
defineSlot("coss-sidebar-menu-badge", "sidebar-menu-badge");
defineSlot("coss-sidebar-menu-skeleton", "sidebar-menu-skeleton");

// The provider coss keeps in React context: expanded or collapsed state (the
// `data-state` and `data-collapsible` attributes the sidebar CSS reads), the
// toggle button and rail, the Cmd/Ctrl+B shortcut, persistence in the
// `sidebar_state` cookie for seven days, and a sheet on small screens. A
// `ui-tooltip` around a menu button opens only while the sidebar shows icons.
const SIDEBAR_COOKIE_NAME = "sidebar_state";
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

type DialogElement = HTMLElement & { open: boolean };

class SidebarProviderElement extends BaseElement {
  #open = true;
  #openMobile = false;
  #isMobile = false;
  #media: MediaQueryList | null = null;
  #collapsible: string | undefined;
  #dialog: DialogElement | null = null;
  #dialogHolder: HTMLElement | null = null;
  #home: {
    parent: ParentNode;
    next: ChildNode | null;
    node: HTMLElement;
  } | null = null;

  connectedCallback(): void {
    if (!this.hasAttribute("data-slot"))
      this.setAttribute("data-slot", "sidebar-wrapper");
    if (this.hasAttribute("default-open")) {
      this.#open = this.getAttribute("default-open") !== "false";
    } else {
      const saved = document.cookie
        .split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith(`${SIDEBAR_COOKIE_NAME}=`));
      if (saved)
        this.#open = saved.slice(SIDEBAR_COOKIE_NAME.length + 1) !== "false";
    }
    // The `md` breakpoint of coss's own useMediaQuery, not Tailwind's.
    this.#media = window.matchMedia("(max-width: 799px)");
    this.#isMobile = this.#media.matches;
    this.#media.addEventListener("change", this.#onMediaChange);
    this.ownerDocument.addEventListener("keydown", this.#onKeyDown);
    this.addEventListener("click", this.#onClick);
    this.addEventListener("openchange", this.#onPartOpenChange, {
      capture: true,
    });
    this.#apply();
    if (this.#isMobile) this.#enterMobile();
  }

  disconnectedCallback(): void {
    this.#media?.removeEventListener("change", this.#onMediaChange);
    this.ownerDocument.removeEventListener("keydown", this.#onKeyDown);
    this.removeEventListener("click", this.#onClick);
    this.removeEventListener("openchange", this.#onPartOpenChange, {
      capture: true,
    });
    this.#exitMobile();
    this.#media = null;
  }

  get open(): boolean {
    return this.#open;
  }

  set open(value: boolean) {
    this.setOpen(Boolean(value));
  }

  get openMobile(): boolean {
    return this.#openMobile;
  }

  set openMobile(value: boolean) {
    this.setOpenMobile(Boolean(value));
  }

  get isMobile(): boolean {
    return this.#isMobile;
  }

  get state(): "expanded" | "collapsed" {
    return this.#open ? "expanded" : "collapsed";
  }

  setOpen(value: boolean | ((current: boolean) => boolean)): void {
    const next = typeof value === "function" ? value(this.#open) : value;
    if (next === this.#open) return;
    this.#open = next;
    const expires = new Date(
      Date.now() + SIDEBAR_COOKIE_MAX_AGE * 1000,
    ).toUTCString();
    document.cookie = `${SIDEBAR_COOKIE_NAME}=${String(next)}; expires=${expires}; path=/`;
    this.#apply();
    this.dispatchEvent(
      new CustomEvent("openchange", {
        detail: { value: next, state: this.state },
      }),
    );
  }

  setOpenMobile(value: boolean | ((current: boolean) => boolean)): void {
    const next = typeof value === "function" ? value(this.#openMobile) : value;
    if (next === this.#openMobile) return;
    this.#openMobile = next;
    if (this.#dialog) this.#dialog.open = next;
    this.dispatchEvent(
      new CustomEvent("openmobilechange", { detail: { value: next } }),
    );
  }

  toggleSidebar(): void {
    if (this.#isMobile) this.setOpenMobile((open) => !open);
    else this.setOpen((open) => !open);
  }

  #sidebar(): HTMLElement | null {
    // The slot element sets its data-slot in its own connectedCallback, which
    // runs after this provider's, so tag lookup covers the first apply.
    return (
      this.querySelector<HTMLElement>('[data-slot="sidebar"]') ??
      this.querySelector<HTMLElement>("coss-sidebar")
    );
  }

  #apply(): void {
    const sidebar = this.#sidebar();
    if (!sidebar) return;
    if (this.#collapsible === undefined) {
      this.#collapsible = sidebar.dataset.collapsible ?? "offcanvas";
    }
    if (this.#collapsible === "none") {
      sidebar.dataset.collapsible = "none";
      sidebar.removeAttribute("data-state");
      return;
    }
    sidebar.dataset.state = this.state;
    sidebar.dataset.collapsible = this.#open ? "" : this.#collapsible;
  }

  #onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "b" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      this.toggleSidebar();
    }
  };

  #onClick = (event: MouseEvent): void => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(".coss-sidebar-trigger, .coss-sidebar-rail"))
      this.toggleSidebar();
  };

  #onPartOpenChange = (event: Event): void => {
    const { target, detail } = event as CustomEvent<{ value: boolean }>;
    if (
      detail.value &&
      (this.#open || this.#isMobile) &&
      target instanceof Element &&
      target.matches("ui-tooltip:has(.coss-sidebar-menu-button)")
    ) {
      event.preventDefault();
    }
  };

  #onMediaChange = (event: MediaQueryListEvent): void => {
    this.#isMobile = event.matches;
    if (this.#isMobile) this.#enterMobile();
    else this.#exitMobile();
  };

  #enterMobile(): void {
    const sidebar = this.#sidebar();
    if (!sidebar || this.#collapsible === "none") return;
    const inner =
      sidebar.querySelector<HTMLElement>('[data-slot="sidebar-inner"]') ??
      sidebar.querySelector<HTMLElement>("coss-sidebar-inner");
    if (!inner) return;
    this.#ensureDialog(sidebar.dataset.side ?? "left");
    if (inner.parentNode && this.#dialogHolder) {
      this.#home = {
        parent: inner.parentNode,
        next: inner.nextSibling,
        node: inner,
      };
      this.#dialogHolder.append(inner);
    }
    if (this.#dialog) this.#dialog.open = this.#openMobile;
  }

  #exitMobile(): void {
    if (this.#dialog) this.#dialog.open = false;
    if (this.#home) {
      const { parent, next, node } = this.#home;
      parent.insertBefore(node, next);
      this.#home = null;
    }
  }

  #ensureDialog(side: string): void {
    if (this.#dialog) {
      this.#dialog
        .querySelector<HTMLElement>('[data-slot="dialog-content"]')
        ?.setAttribute("data-side", side);
      this.#dialog
        .querySelector<HTMLElement>('[data-slot="dialog-viewport"]')
        ?.setAttribute("data-side", side);
      return;
    }
    const doc = this.ownerDocument;
    const dialog = doc.createElement("ui-dialog") as DialogElement;
    dialog.setAttribute("data-sheet", "");
    const backdrop = doc.createElement("ui-dialog-backdrop");
    backdrop.setAttribute("hidden", "");
    const viewport = doc.createElement("ui-dialog-viewport");
    viewport.setAttribute("hidden", "");
    viewport.setAttribute("data-side", side);
    const content = doc.createElement("ui-dialog-content");
    content.setAttribute("hidden", "");
    content.setAttribute("data-mobile", "true");
    content.setAttribute("data-side", side);
    const title = doc.createElement("ui-dialog-title");
    title.textContent = "Sidebar";
    const description = doc.createElement("ui-dialog-description");
    description.textContent = "Displays the mobile sidebar.";
    const holder = doc.createElement("div");
    holder.className = "flex h-full w-full flex-col";
    content.append(title, description, holder);
    viewport.append(content);
    dialog.append(backdrop, viewport);
    dialog.addEventListener("openchange", (event) => {
      const value = (event as CustomEvent<{ value: boolean }>).detail?.value;
      if (value === false && this.#openMobile) this.setOpenMobile(false);
    });
    this.#dialog = dialog;
    this.#dialogHolder = holder;
    this.append(dialog);
  }
}

defineElement("coss-sidebar-wrapper", SidebarProviderElement);
