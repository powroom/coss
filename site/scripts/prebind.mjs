// Build-time prebind capture for docs previews.
//
// Runs UI SDK in jsdom: inserts a particle's raw markup, lets its
// elements bind (data-slot, state and ARIA attributes), runs the
// particle's mount script, then serializes the bound markup with
// generated ids, id references to them, and layout-measured
// custom-property style values removed (percent/constant bind
// styles such as slider thumb position stay). The result is
// emitted inside Declarative Shadow DOM so the preview is styled
// and final at first paint and the elements upgrade in place as a
// visual no-op (UI SDK's server-rendering guidance: author initial
// markup to match the bound state).
//
// Fidelity was proven against real Chrome for every particle: the
// captured attributes match what UI SDK writes after bind, except
// image-load state (jsdom keeps the truthful pre-load "loading"),
// layout-derived scroll attrs, and calendar fixed-weeks, which the
// emitted attribute makes deterministic. Any capture error fails
// the build loudly instead of emitting unbound markup.
import { existsSync } from "node:fs";
import path from "node:path";
import { createServer, createServerModuleRunner } from "vite";
import { JSDOM } from "jsdom";

const REF_ATTRS = [
  "aria-labelledby",
  "aria-describedby",
  "aria-controls",
  "aria-owns",
  "aria-activedescendant",
  "for",
  "headers",
];

// Globals jsdom must not overwrite: its timer/performance/console
// implementations recurse through the runtime's bare globals.
const SKIP_GLOBALS = new Set([
  "setTimeout",
  "setInterval",
  "clearTimeout",
  "clearInterval",
  "queueMicrotask",
  "setImmediate",
  "clearImmediate",
  "performance",
  "console",
]);

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
class IntersectionObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

function installJsdomGlobals(window) {
  // APIs jsdom does not implement (jsdom's documented stubbing pattern).
  window.ResizeObserver = ResizeObserverStub;
  window.IntersectionObserver = IntersectionObserverStub;
  if (!window.Element.prototype.scrollIntoView) {
    window.Element.prototype.scrollIntoView = function () {};
  }
  if (!window.Element.prototype.getAnimations) {
    window.Element.prototype.getAnimations = function () {
      return [];
    };
  }
  if (!window.Selection.prototype.getComposedRanges) {
    window.Selection.prototype.getComposedRanges = function () {
      return [];
    };
  }
  window.document.fonts ??= new window.EventTarget();
  if (!window.HTMLElement.prototype.showPopover) {
    window.HTMLElement.prototype.showPopover = function () {
      this.setAttribute("open", "");
    };
  }
  if (!window.HTMLElement.prototype.hidePopover) {
    window.HTMLElement.prototype.hidePopover = function () {
      this.removeAttribute("open");
    };
  }
  // jsdom's ElementInternals lacks setFormValue/setValidity, which UI
  // SDK's form association calls at bind. They only affect form
  // submission/validation, never rendered attributes; fill only what
  // is missing.
  if (window.HTMLElement.prototype.attachInternals) {
    const origAttachInternals = window.HTMLElement.prototype.attachInternals;
    window.HTMLElement.prototype.attachInternals = function () {
      const internals = origAttachInternals.call(this);
      if (typeof internals.setFormValue !== "function") {
        internals.setFormValue = function () {};
      }
      if (typeof internals.setValidity !== "function") {
        internals.setValidity = function () {};
      }
      if (typeof internals.checkValidity !== "function") {
        internals.checkValidity = function () {
          return true;
        };
      }
      if (typeof internals.reportValidity !== "function") {
        internals.reportValidity = function () {
          return true;
        };
      }
      return internals;
    };
  }
  if (!window.matchMedia) {
    window.matchMedia = (query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {
        return false;
      },
    });
  }
  // Expose the jsdom realm to modules imported in this realm.
  for (const key of Object.getOwnPropertyNames(window)) {
    if (SKIP_GLOBALS.has(key)) continue;
    try {
      globalThis[key] = window[key];
    } catch {
      // Node defines some globals (e.g. navigator) as getter-only.
    }
  }
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.self = window;
  globalThis.ResizeObserver = ResizeObserverStub;
  globalThis.IntersectionObserver = IntersectionObserverStub;
}

function walkElements(node, fn) {
  if (node.nodeType === 1) fn(node);
  if (node.tagName === "TEMPLATE" && node.content) {
    for (const child of node.content.childNodes) walkElements(child, fn);
  }
  if (node.childNodes)
    for (const child of node.childNodes) walkElements(child, fn);
}

// UI SDK keeps the message of these out of the page while the list has items.
const EMPTY_PARTS =
  "ui-combobox-empty, ui-autocomplete-empty, ui-command-empty, ui-select-empty";

// Snapshot authored state synchronously after parsing, before the
// bind microtask runs, so bind-written values can be told apart from
// authored ones during serialization.
function snapshotRaw(container) {
  const raw = new WeakMap();
  const rawIds = new Set();
  walkElements(container, (el) => {
    const id = el.getAttribute("id");
    if (id) rawIds.add(id);
    raw.set(el, {
      style: el.getAttribute("style"),
      empty: el.childNodes.length === 0,
      disabled: el.hasAttribute("disabled"),
      tabindex: el.hasAttribute("tabindex"),
      checked: "checked" in el ? el.checked : undefined,
      selected: "selected" in el ? el.selected : undefined,
      value: "value" in el ? el.value : undefined,
      message: el.matches(EMPTY_PARTS) ? el.innerHTML : undefined,
    });
  });
  return { raw, rawIds };
}

const LENGTH_UNIT =
  /-?\d*\.?\d+(?:px|rem|em|vw|vh|vmin|vmax|svw|svh|lvw|lvh|dvw|dvh|ch|ex|cap|ic|lh|rlh|cm|mm|in|pt|pc|q)\b/i;

// Filter a bind-written style to its layout-independent declarations:
// UI SDK writes measured values (scroll thumb sizes, tab indicator
// geometry) as custom properties with px lengths, which jsdom
// cannot measure, so those declarations go (the bind rewrites them
// at upgrade). Percent, keyword and constant declarations (slider
// thumb position, meter value, the 1px avatar clip) are exact at
// any layout and stay, so first paint matches the upgraded state.
function filterBindStyle(styleText) {
  const kept = [];
  for (const decl of styleText.split(";")) {
    const trimmed = decl.trim();
    if (!trimmed) continue;
    const colon = trimmed.indexOf(":");
    if (colon === -1) continue;
    const prop = trimmed.slice(0, colon).trim();
    const value = trimmed.slice(colon + 1).trim();
    if (prop.startsWith("--") && LENGTH_UNIT.test(value)) continue;
    kept.push(`${prop}: ${value}`);
  }
  return kept.length ? kept.join("; ") + ";" : "";
}

const LABELLED = new Set(["ui-select-value", "ui-calendar-heading"]);
const COPIED_ATTR = /^(?:class|style|data-.+)$/;

// The same content in elements UI SDK never binds. Its wrappers, which
// have no box and no data-slot, give way to what they hold.
function plainCopy(node) {
  if (node.nodeType !== 1 || node.localName === "svg") {
    return [node.cloneNode(true)];
  }
  const children = [...node.childNodes].flatMap(plainCopy);
  const custom = node.localName.includes("-");
  if (custom && !node.hasAttribute("data-slot")) return children;
  const copy = node.ownerDocument.createElement(
    custom ? "span" : node.localName,
  );
  for (const { name, value } of node.attributes) {
    if (COPIED_ATTR.test(name)) copy.setAttribute(name, value);
  }
  copy.append(...children);
  return [copy];
}

// UI SDK takes the content it finds at upgrade as the author's own: it never
// updates it, and calendar weeks would even show twice. So what it rendered
// here leaves the markup, and a plain copy marked data-prebound shows until
// the element is defined (styles/prebound.css, wc-preview.ts).
function copyGeneratedContent(container, raw) {
  for (const weeks of container.querySelectorAll("ui-calendar-weeks")) {
    const copy = weeks.ownerDocument.createElement("div");
    copy.setAttribute("data-prebound", "weeks");
    for (const week of weeks.querySelectorAll(":scope > ui-calendar-week")) {
      const row = weeks.ownerDocument.createElement("div");
      for (const cell of week.children) {
        const [plain] = cell.hasAttribute("data-slot")
          ? plainCopy(cell)
          : [cell.cloneNode(false)];
        row.append(plain);
      }
      copy.append(row);
      week.remove();
    }
    weeks.after(copy);
  }
  for (const select of container.querySelectorAll(
    ":is(ui-calendar-month-select, ui-calendar-year-select) > select",
  )) {
    if (!raw.get(select)?.empty) continue;
    const copy = select.cloneNode(false);
    copy.setAttribute("data-prebound", "");
    const chosen = select.selectedOptions[0];
    if (chosen) copy.append(chosen.cloneNode(true));
    select.replaceChildren();
    select.after(copy);
  }
  for (const chip of container.querySelectorAll("ui-combobox-chip")) {
    if (raw.has(chip)) continue;
    const [copy] = plainCopy(chip);
    copy.setAttribute("data-prebound", "");
    chip.replaceWith(copy);
  }
}

function toPreboundMarkup(container, raw, rawIds) {
  copyGeneratedContent(container, raw);
  // The popup content UI SDK renders from an `items` property leaves too: the
  // mount script sets `items` again at upgrade.
  for (const root of container.querySelectorAll(
    "ui-select, ui-combobox, ui-autocomplete",
  )) {
    if (!root.items) continue;
    const content = root.querySelector(`:scope > ${root.localName}-content`);
    if (content && !raw.has(content)) content.remove();
    root
      .querySelector(`${root.localName}-list`)
      ?.querySelectorAll(`${root.localName}-item`)
      .forEach((item) => {
        if (!raw.has(item)) item.remove();
      });
  }
  walkElements(container, (el) => {
    const authored = raw.get(el);
    // UI SDK writes the selected label or the month into these only when
    // they are empty at bind. Text it wrote goes on data-prebound-label,
    // which shows only until the element is defined, so the preview is not
    // blank at first paint (preview-preflight.css).
    if (LABELLED.has(el.localName) && (!authored || authored.empty)) {
      const label = el.textContent;
      el.replaceChildren();
      if (label) el.setAttribute("data-prebound-label", label);
    }
    if (authored?.message && !el.hasChildNodes()) {
      el.innerHTML = authored.message;
    }
    // Keep an authored style the bind did not touch verbatim.
    // Bind-written styles keep only their layout-independent
    // declarations (see filterBindStyle).
    const currentStyle = el.getAttribute("style");
    if (
      currentStyle !== null &&
      (!authored || authored.style !== currentStyle)
    ) {
      const kept = filterBindStyle(currentStyle);
      if (kept) el.setAttribute("style", kept);
      else el.removeAttribute("style");
    }
    // Drop generated ids; keep authored ones.
    const id = el.getAttribute("id");
    if (id && !rawIds.has(id)) el.removeAttribute("id");
    // Drop references to generated ids; keep authored ones.
    for (const attr of REF_ATTRS) {
      const value = el.getAttribute(attr);
      if (value === null) continue;
      const kept = value.split(/\s+/).filter((token) => rawIds.has(token));
      if (kept.length === 0) el.removeAttribute(attr);
      else el.setAttribute(attr, kept.join(" "));
    }
    // A step button at its limit is disabled by the bind. UI SDK would take the
    // attribute for the author's at upgrade and never lift it.
    if (
      authored?.disabled === false &&
      el.closest("ui-number-input-increment, ui-number-input-decrement")
    ) {
      el.removeAttribute("disabled");
    }
    // The same goes for the tab stop of a scroll area or a tab panel, which
    // depends on what they hold and on how much of it fits.
    if (
      authored?.tabindex === false &&
      el.matches("ui-scroll-area-viewport, ui-tabs-panel")
    ) {
      el.removeAttribute("tabindex");
    }
    // An indicator is visible once UI SDK has measured what it marks.
    if (el.matches("ui-tabs-indicator, ui-segmented-control-indicator")) {
      el.removeAttribute("data-visible");
    }
    // Reflect bind-set form properties that have no attribute form.
    if (authored) {
      if (authored.checked !== undefined && el.checked !== authored.checked) {
        el.toggleAttribute("checked", el.checked);
      }
      if (
        authored.selected !== undefined &&
        el.selected !== authored.selected
      ) {
        el.toggleAttribute("selected", el.selected);
      }
      if (authored.value !== undefined && el.value !== authored.value) {
        if (el.tagName === "TEXTAREA") el.textContent = el.value;
        else if (el.tagName === "INPUT") el.setAttribute("value", el.value);
      }
    }
  });
  return container.innerHTML;
}

export function createPrebinder({
  elementsDir,
  previewModules,
  scriptPathFor,
}) {
  const dom = new JSDOM(
    "<!doctype html><html><head></head><body></body></html>",
    {
      url: "http://localhost/",
      pretendToBeVisual: true,
    },
  );
  const { window } = dom;
  installJsdomGlobals(window);

  const importedModules = new Set();
  const importedScripts = new Map();
  const cache = new Map();

  // Element and mount modules load through one persistent Vite module
  // runner (createServerModuleRunner, the documented replacement for
  // ssrLoadModule): Vite's resolver handles their extensionless
  // imports and CSS, and the runner evaluates in this realm, so the
  // jsdom globals installed above are the ones the modules see. A
  // single runner keeps a single module graph, so each module
  // evaluates once across all captures.
  let server = null;
  let runnerPromise = null;
  function ensureRunner() {
    runnerPromise ??= (async () => {
      server = await createServer({
        root: path.resolve(import.meta.dirname, ".."),
        configFile: false,
        envDir: false,
        appType: "custom",
        logLevel: "warn",
        optimizeDeps: { noDiscovery: true },
        server: { middlewareMode: true, watch: null, hmr: false },
        environments: {
          ssr: {
            dev: { moduleRunnerTransform: true },
            resolve: {
              external: true,
              mainFields: [],
              conditions: ["node"],
            },
          },
        },
      });
      return createServerModuleRunner(server.environments.ssr, {
        hmr: false,
      });
    })();
    return runnerPromise;
  }
  let activeErrors = null;
  process.on("uncaughtException", (error) => {
    if (activeErrors) activeErrors.push(`uncaught: ${error.message}`);
    else {
      console.error("prebind: uncaught outside a capture:", error);
      throw error;
    }
  });
  process.on("unhandledRejection", (error) => {
    if (activeErrors)
      activeErrors.push(`unhandled: ${error?.message ?? error}`);
    else {
      console.error("prebind: unhandled rejection outside a capture:", error);
      throw error;
    }
  });

  async function importModule(mod) {
    if (importedModules.has(mod)) return;
    importedModules.add(mod);
    await (await ensureRunner()).import(path.join(elementsDir, `${mod}.ts`));
  }

  async function ensureModules(name) {
    for (const mod of previewModules[name] ?? []) {
      await importModule(mod);
    }
  }

  async function loadMount(scriptPath) {
    if (!importedScripts.has(scriptPath)) {
      importedScripts.set(
        scriptPath,
        (async () => {
          const mod = await (await ensureRunner()).import(scriptPath);
          return mod.mount ?? null;
        })(),
      );
    }
    return importedScripts.get(scriptPath);
  }

  // UI SDK binds in a microtask after connect (the flush queue in its
  // define-element module), and bind reactions can schedule further
  // microtasks, timers or frames. Its presence motion writes across
  // a frame boundary with an idle frame in between (data-starting-
  // style is set, then removed a frame and a task later; the exit
  // settle waits two frames before resetting), so one mutation-free
  // task plus frame can still fall inside a scheduled gap. Wait for
  // two consecutive mutation-free cycles instead of guessing a round
  // count; takeRecords() drains records still queued for delivery,
  // so each check sees every mutation made so far.
  async function settle(target) {
    let mutations = 0;
    const observer = new window.MutationObserver((records) => {
      mutations += records.length;
    });
    observer.observe(target, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true,
    });
    const drain = () => {
      mutations += observer.takeRecords().length;
      return mutations;
    };
    try {
      let quietCycles = 0;
      while (quietCycles < 2) {
        const before = drain();
        await new Promise((r) => {
          setTimeout(r, 0);
        });
        await new Promise((r) => {
          window.requestAnimationFrame(r);
        });
        quietCycles = drain() === before ? quietCycles + 1 : 0;
      }
    } finally {
      observer.disconnect();
    }
  }

  async function prebind(name, html, variant) {
    const key = `${variant}:${name}`;
    if (cache.has(key)) return cache.get(key);
    const errors = [];
    activeErrors = errors;
    try {
      await ensureModules(name);
      const container = window.document.createElement("div");
      container.innerHTML = html;
      const { raw, rawIds } = snapshotRaw(container);
      window.document.body.replaceChildren(container);
      await settle(container);
      const scriptPath = scriptPathFor(name, variant);
      if (scriptPath && existsSync(scriptPath)) {
        const mount = await loadMount(scriptPath);
        if (mount) mount(container);
        await settle(container);
      }
      const result = toPreboundMarkup(container, raw, rawIds);
      window.document.body.replaceChildren();
      if (errors.length) {
        throw new Error(
          `prebind ${key} failed (${errors.join("; ")}); refusing to emit unbound markup`,
        );
      }
      cache.set(key, result);
      return result;
    } finally {
      activeErrors = null;
    }
  }

  // Close the Vite server and the jsdom window when captures are
  // done: their timers and animation-frame loop otherwise keep the
  // host process's event loop alive after the build's work finished.
  prebind.dispose = async () => {
    try {
      if (runnerPromise) {
        const activeRunner = await runnerPromise;
        await activeRunner.close();
        const devServer = server;
        if (devServer) await devServer.close();
      }
    } finally {
      window.close();
    }
  };

  // The display defaults UI SDK's kernel writes into its adopted
  // sheet at upgrade (part displays such as table-cell calendar
  // cells). Capturing every preview module finalizes that sheet in
  // the jsdom document; the build prepends it to the preview
  // stylesheet so Declarative Shadow DOM previews paint with the
  // same displays before upgrade, with no layout pop at upgrade.
  prebind.displayCss = async () => {
    const modules = new Set(Object.values(previewModules).flat());
    for (const mod of modules) await importModule(mod);
    await settle(window.document);
    const style = window.document.querySelector('style[id^="ui-sdk-web-"]');
    return style?.textContent ?? "";
  };
  return prebind;
}
