import "@ui-sdk/web/popover";
import { matchRanges } from "@ui-sdk/core/text-match";
import type { UiElement } from "@ui-sdk/web";
import "./theme.css";
import "./scroll-area";
import "./composer.css";
import { BaseElement, defineElement, defineSlot } from "./define-slot";

defineSlot("coss-composer-input", "composer-input");
defineSlot("coss-composer-list", "composer-list", {
  "aria-label": "Suggestions",
  role: "listbox",
});
defineSlot("coss-composer-status", "composer-status", { role: "status" });
defineSlot("coss-composer-actions", "composer-actions");
defineSlot("coss-composer-action-group", "composer-action-group");

export type ComposerTokenPart = {
  type: "mention" | "action";
  id: string;
  label: string;
  trigger: string;
  kind?: string;
  data?: string;
  text?: string;
};
export type ComposerPart = { type: "text"; text: string } | ComposerTokenPart;
/** A draft: its text and tokens, in order. */
export type ComposerValue = readonly ComposerPart[];

export type ComposerItemValue = {
  id: string;
  label: string;
  disabled?: boolean;
  description?: string;
  type?: "mention" | "action" | "text";
  kind?: string;
  data?: string;
  text?: string;
};
export type ComposerItemGroup = {
  type: "group";
  label: string;
  items: readonly ComposerItemValue[];
};

export type ComposerTrigger = {
  character: string;
  items: readonly (ComposerItemValue | ComposerItemGroup)[];
  status?: "ready" | "loading" | "error";
  itemsFor?: string;
  queryKey?: string;
  showEmpty?: boolean;
  maxQueryLength?: number;
  filter?: ((item: ComposerItemValue, query: string) => boolean) | null;
};

export type ComposerQuery = { character: string; text: string; key: string };

export type ComposerEvents = {
  /** A new draft, before it is taken. Cancel it to keep the old one. */
  valuechange: CustomEvent<{
    value: ComposerValue;
    reason: "input" | "selection" | "history" | "reset";
  }>;
  /** What is typed after a trigger, or `null` once nothing is. */
  querychange: CustomEvent<{ value: ComposerQuery | null }>;
  submit: CustomEvent<{ value: ComposerValue }>;
};

export function getComposerText(value: ComposerValue): string {
  return value
    .map((part) =>
      part.type === "text"
        ? part.text
        : (part.text ?? part.trigger + part.label),
    )
    .join("");
}

function pushText(parts: ComposerPart[], text: string): void {
  if (!text) return;
  const previous = parts.at(-1);
  if (previous?.type === "text") previous.text += text;
  else parts.push({ type: "text", text });
}

function normalizeValue(value: ComposerValue): ComposerValue {
  const parts: ComposerPart[] = [];
  for (const part of value) {
    if (part.type === "text") pushText(parts, part.text);
    else parts.push(part);
  }
  return parts;
}

function equalValue(left: ComposerValue, right: ComposerValue): boolean {
  const a = normalizeValue(left);
  const b = normalizeValue(right);
  return (
    a.length === b.length &&
    a.every((part, index) => {
      const other = b[index];
      if (part.type === "text")
        return other?.type === "text" && other.text === part.text;
      return (
        other?.type === part.type &&
        other.id === part.id &&
        other.label === part.label &&
        other.trigger === part.trigger &&
        other.kind === part.kind &&
        other.data === part.data &&
        other.text === part.text
      );
    })
  );
}

function readToken({ dataset }: HTMLElement): ComposerTokenPart {
  return {
    type: dataset.composerToken === "action" ? "action" : "mention",
    id: dataset.id ?? "",
    label: dataset.label ?? "",
    trigger: dataset.trigger ?? "@",
    ...(dataset.kind && { kind: dataset.kind }),
    ...(dataset.data !== undefined && { data: dataset.data }),
    ...(dataset.text !== undefined && { text: dataset.text }),
  };
}

const isBlock = (node: Node | undefined): boolean =>
  node instanceof HTMLElement &&
  (node.tagName === "DIV" || node.tagName === "P");

function readValue(
  root: HTMLElement,
  ignoreTrailingPlaceholder = true,
): ComposerValue {
  if (root instanceof HTMLTextAreaElement) {
    return root.value ? [{ type: "text", text: root.value }] : [];
  }
  const parts: ComposerPart[] = [];
  function children(parent: HTMLElement): void {
    const nodes = [...parent.childNodes];
    for (const [index, node] of nodes.entries()) {
      if (node instanceof Text) {
        pushText(parts, node.data);
      } else if (!(node instanceof HTMLElement)) {
        // Comments and the like hold no text.
      } else if (node.dataset.composerToken) {
        parts.push(readToken(node));
      } else if (node instanceof HTMLBRElement) {
        if (node.hasAttribute("data-composer-placeholder")) continue;
        // Browsers end empty lines with a placeholder BR, which is not another newline.
        if (!ignoreTrailingPlaceholder || index !== nodes.length - 1)
          pushText(parts, "\n");
      } else {
        if (
          isBlock(node) &&
          index > 0 &&
          !(nodes[index - 1] instanceof HTMLBRElement)
        ) {
          pushText(parts, "\n");
        }
        children(node);
        if (
          isBlock(node) &&
          index < nodes.length - 1 &&
          !isBlock(nodes[index + 1])
        ) {
          pushText(parts, "\n");
        }
      }
    }
  }
  children(root);
  return parts;
}

type ComposerSelection = { anchor: number; focus: number };

// The selection when it is inside `input`. In a shadow root, only composed ranges reach it.
function selectedRange(input: HTMLElement): Range | null {
  const root = input.getRootNode();
  const [selected] =
    document.getSelection()?.getComposedRanges({
      shadowRoots: root instanceof ShadowRoot ? [root] : [],
    }) ?? [];
  if (
    !selected ||
    !input.contains(selected.startContainer) ||
    !input.contains(selected.endContainer)
  ) {
    return null;
  }
  const range = document.createRange();
  range.setStart(selected.startContainer, selected.startOffset);
  range.setEnd(selected.endContainer, selected.endOffset);
  return range;
}

// Offsets count the draft's text, so chip labels and their icons do not move the caret.
function readSelection(input: HTMLElement): ComposerSelection | null {
  const backward = (start: number, end: number): ComposerSelection => ({
    anchor: end,
    focus: start,
  });
  const forward = (start: number, end: number): ComposerSelection => ({
    anchor: start,
    focus: end,
  });
  if (input instanceof HTMLTextAreaElement) {
    if (!input.matches(":focus")) return null;
    const order = input.selectionDirection === "backward" ? backward : forward;
    return order(input.selectionStart, input.selectionEnd);
  }
  const range = selectedRange(input);
  if (!range) return null;
  const offset = (node: Node, position: number): number => {
    const before = document.createRange();
    before.selectNodeContents(input);
    before.setEnd(node, position);
    const content = document.createElement("div");
    content.append(before.cloneContents());
    return getComposerText(readValue(content, false)).length;
  };
  const order =
    document.getSelection()?.direction === "backward" ? backward : forward;
  return order(
    offset(range.startContainer, range.startOffset),
    offset(range.endContainer, range.endOffset),
  );
}

function restoreSelection(
  input: HTMLElement,
  selection: ComposerSelection | null,
): void {
  if (!selection) return;
  if (input instanceof HTMLTextAreaElement) {
    input.setSelectionRange(
      Math.min(selection.anchor, selection.focus),
      Math.max(selection.anchor, selection.focus),
      selection.anchor > selection.focus ? "backward" : "forward",
    );
    return;
  }
  function point(offset: number): [Node, number] {
    let remaining = offset;
    for (const [index, node] of [...input.childNodes].entries()) {
      const { length } =
        node instanceof HTMLElement && node.dataset.composerToken
          ? getComposerText([readToken(node)])
          : (node.textContent ?? "");
      if (remaining <= length) {
        return node instanceof Text
          ? [node, remaining]
          : [input, index + (remaining > 0 ? 1 : 0)];
      }
      remaining -= length;
    }
    return [input, input.childNodes.length];
  }
  document
    .getSelection()
    ?.setBaseAndExtent(...point(selection.anchor), ...point(selection.focus));
}

function insertText(input: HTMLElement, text: string): void {
  const range = selectedRange(input);
  if (!range) return;
  const node = document.createTextNode(text.replace(/\r\n?/g, "\n"));
  range.deleteContents();
  range.insertNode(node);
  document.getSelection()?.collapse(node, node.length);
}

type ActiveQuery = ComposerQuery & {
  node: Text;
  start: number;
  end: number;
  spaceAfter: boolean;
};

function parseQuery(
  text: string,
  caret: number,
  triggers: readonly ComposerTrigger[],
): Omit<ActiveQuery, "key" | "node"> | null {
  let start = -1;
  let character = "";
  for (const trigger of triggers) {
    if (!trigger.character || trigger.character.length > caret) continue;
    const index = text.lastIndexOf(
      trigger.character,
      caret - trigger.character.length,
    );
    if (index > start) {
      start = index;
      character = trigger.character;
    }
  }
  if (start < 0 || (start > 0 && !/\s/u.test(text.charAt(start - 1))))
    return null;

  const beforeCaret = text.slice(start + character.length, caret);
  if (/^\s/u.test(beforeCaret)) return null;
  if (!/^[\p{L}\p{M}\p{N}\p{Zs}_.’'+-]*$/u.test(beforeCaret)) return null;

  // Complete the word at the caret without consuming subsequent prose.
  const suffix =
    /^[\p{L}\p{M}\p{N}_.’'+-]*/u.exec(text.slice(caret))?.[0] ?? "";
  return {
    character,
    text: (beforeCaret + suffix).replace(/\p{Zs}+/gu, " ").trim(),
    start,
    end: caret + suffix.length,
    spaceAfter: !suffix && /\p{Zs}$/u.test(beforeCaret),
  };
}

const queryNodeIds = new WeakMap<Text, number>();
let nextQueryNodeId = 0;

function readQuery(
  input: HTMLElement,
  triggers: readonly ComposerTrigger[],
): ActiveQuery | null {
  const range = selectedRange(input);
  const node = range?.startContainer;
  if (
    !range?.collapsed ||
    !(node instanceof Text) ||
    node.parentElement?.closest("[data-composer-token]")
  ) {
    return null;
  }
  let caret = range.startOffset;
  let merged = false;
  // Paste and token deletion can leave one query split across adjacent text nodes.
  while (node.previousSibling instanceof Text) {
    const previous = node.previousSibling;
    caret += previous.length;
    node.insertData(0, previous.data);
    previous.remove();
    merged = true;
  }
  while (node.nextSibling instanceof Text) {
    const next = node.nextSibling;
    node.appendData(next.data);
    next.remove();
    merged = true;
  }
  if (merged) document.getSelection()?.collapse(node, caret);

  const query = parseQuery(node.data, caret, triggers);
  if (!query) return null;
  const { maxQueryLength = Number.POSITIVE_INFINITY } =
    triggers.find((trigger) => trigger.character === query.character) ?? {};
  if (query.text.length > maxQueryLength) return null;
  const before = node.previousSibling?.textContent;
  if (query.start === 0 && before && !/\s$/u.test(before)) return null;

  if (!queryNodeIds.has(node)) queryNodeIds.set(node, ++nextQueryNodeId);
  return {
    ...query,
    node,
    key: `${queryNodeIds.get(node)}:${query.character}:${query.start}:${caret}:${query.text}`,
  };
}

function continuesPastQuery(label: string, query: string): boolean {
  const normalize = (text: string): string =>
    text
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/\s+/gu, " ")
      .toLocaleLowerCase();
  return ` ${normalize(label)}`.includes(` ${normalize(query)} `);
}

type Suggestions = { label?: string; items: ComposerItemValue[] }[];

// The trigger's groups with the items that match, each run of items outside a group as one without
// a label.
function filterItems(
  { filter, items }: ComposerTrigger,
  query: string,
): Suggestions {
  const matches = (item: ComposerItemValue): boolean =>
    filter
      ? filter(item, query)
      : filter === null ||
        !query ||
        matchRanges(item.label, query, "contains").length > 0;
  const groups: Suggestions = [];
  for (const entry of items) {
    if (entry.type === "group") {
      groups.push({ label: entry.label, items: entry.items.filter(matches) });
    } else if (matches(entry)) {
      const last = groups.at(-1);
      if (last && last.label === undefined) last.items.push(entry);
      else groups.push({ items: [entry] });
    }
  }
  return groups.filter((group) => group.items.length > 0);
}

const CLIPBOARD_TYPE = "application/x-coss-composer";

function parseClipboard(raw: string): ComposerValue | null {
  if (!raw || raw.length > 100_000) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(value) || value.length > 1_000) return null;
  const parts: ComposerPart[] = [];
  for (const part of value as Partial<Record<string, unknown>>[]) {
    if (part?.type === "text" && typeof part.text === "string") {
      parts.push({ type: "text", text: part.text });
      continue;
    }
    if (
      (part?.type !== "mention" && part?.type !== "action") ||
      typeof part.id !== "string" ||
      typeof part.label !== "string" ||
      typeof part.trigger !== "string"
    ) {
      return null;
    }
    parts.push({
      type: part.type,
      id: part.id,
      label: part.label,
      trigger: part.trigger,
      ...(typeof part.kind === "string" && { kind: part.kind }),
      ...(typeof part.data === "string" && { data: part.data }),
      ...(typeof part.text === "string" && { text: part.text }),
    });
  }
  return parts;
}

function writeAttribute(el: Element, name: string, value: string | null): void {
  if (el.getAttribute(name) === value) return;
  if (value === null) el.removeAttribute(name);
  else el.setAttribute(name, value);
}

// Moves only the nodes that are out of place, so a picture that stays does not load again.
function setChildren(parent: Element, nodes: readonly Node[]): void {
  const kept = new Set(nodes);
  for (const child of [...parent.childNodes])
    if (!kept.has(child)) child.remove();
  for (const [index, node] of nodes.entries()) {
    const current = parent.childNodes[index] ?? null;
    if (current !== node) parent.insertBefore(node, current);
  }
}

// What a press leaves alone instead of moving the focus to the input.
const CONTROLS =
  "button, a, input, select, textarea, label, summary, [data-slot='composer-input'], [contenteditable], [role='button'], [role='combobox'], [role='menuitem'], [tabindex]:not([tabindex='-1'])";

type Snapshot = { value: ComposerValue; selection: ComposerSelection | null };
type History = {
  current: Snapshot;
  past: Snapshot[];
  future: Snapshot[];
  inputType: string;
  timestamp: number;
};

const newHistory = (value: ComposerValue): History => ({
  current: { value, selection: null },
  past: [],
  future: [],
  inputType: "",
  timestamp: 0,
});

let listCount = 0;

/** Owns the draft, its suggestions and its submission. Wraps the element with `data-slot="composer"`. */
export class ComposerElement extends (BaseElement as new () => UiElement<ComposerEvents>) {
  static readonly observedAttributes = [
    "allow-empty",
    "disabled",
    "name",
    "read-only",
    "submit-disabled",
    "token-variant",
  ];

  /** Runs an item of type `action` as a command. Without it, the item becomes a token. */
  onAction?: (item: ComposerItemValue, query: ComposerQuery) => void;
  /** Fills a suggestion's element. Without it, a suggestion shows its label. */
  renderItem?: (item: ComposerItemValue, el: HTMLElement) => void;
  /** What a screen reader hears when suggestions show. An empty string says nothing. */
  getSuggestionsAnnouncement?: (count: number) => string;

  #frame: HTMLElement | null = null;
  #input: HTMLElement | null = null;
  #listeners: AbortController | null = null;
  #sizes: ResizeObserver | null = null;
  #controls = new Set<Element>();
  #measureFrame = 0;
  #updating = false;

  #value: ComposerValue | null = null;
  #defaultValue: ComposerValue | null = null;
  #history = newHistory([]);
  #pendingInput: { type: string; selection: ComposerSelection | null } = {
    type: "",
    selection: null,
  };
  #lastSelection: ComposerSelection | null = null;
  #composing = false;
  #compositionValue: ComposerValue = [];
  #ignoreCompositionInput = false;
  #renderToken?: (token: ComposerTokenPart, el: HTMLElement) => void;

  #triggers: readonly ComposerTrigger[] = [];
  #query: ActiveQuery | null = null;
  #announcedQuery: string | undefined;
  #dismissedQuery: string | null = null;
  #matches: Suggestions | null = null;
  #highlighted: string | undefined;
  #rows = new Map<string, { item: ComposerItemValue; el: HTMLButtonElement }>();
  #groups = new Map<string, { el: HTMLElement; heading: HTMLElement }>();

  /** The draft. */
  get value(): ComposerValue {
    return this.#value ?? [];
  }
  set value(value: ComposerValue) {
    this.#setValue(value);
  }

  /** The first draft, which a form reset returns to. */
  get defaultValue(): ComposerValue {
    return this.#defaultValue ?? [];
  }
  set defaultValue(value: ComposerValue) {
    const unchanged = equalValue(this.value, this.defaultValue);
    this.#defaultValue = value;
    if (unchanged) this.#setValue(value);
  }

  /** The draft as plain text. */
  get text(): string {
    return getComposerText(this.value);
  }

  get isEmpty(): boolean {
    return !this.text;
  }

  get canSubmit(): boolean {
    return (
      !this.#composing &&
      !this.disabled &&
      !this.readOnly &&
      !this.submitDisabled &&
      (this.allowEmpty || !!this.text.trim())
    );
  }

  get triggers(): readonly ComposerTrigger[] {
    return this.#triggers;
  }
  set triggers(triggers: readonly ComposerTrigger[]) {
    this.#triggers = triggers;
    this.#matches = null;
    if (!this.#trigger) this.#setQuery(null);
    this.#update();
  }

  /** Changes a token's element, which holds its label. */
  get renderToken():
    | ((token: ComposerTokenPart, el: HTMLElement) => void)
    | undefined {
    return this.#renderToken;
  }
  set renderToken(
    render: ((token: ComposerTokenPart, el: HTMLElement) => void) | undefined,
  ) {
    this.#renderToken = render;
    this.#renderTokens();
  }

  /** `error` and `loading` come from the trigger being typed. */
  get status(): "ready" | "loading" | "error" {
    return this.#trigger?.status ?? "ready";
  }

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }
  set disabled(value: boolean) {
    this.toggleAttribute("disabled", value);
  }

  get readOnly(): boolean {
    return this.hasAttribute("read-only");
  }
  set readOnly(value: boolean) {
    this.toggleAttribute("read-only", value);
  }

  get submitDisabled(): boolean {
    return this.hasAttribute("submit-disabled");
  }
  set submitDisabled(value: boolean) {
    this.toggleAttribute("submit-disabled", value);
  }

  get allowEmpty(): boolean {
    return this.hasAttribute("allow-empty");
  }
  set allowEmpty(value: boolean) {
    this.toggleAttribute("allow-empty", value);
  }

  get submitOnEmptySuggestions(): boolean {
    return this.hasAttribute("submit-on-empty-suggestions");
  }
  set submitOnEmptySuggestions(value: boolean) {
    this.toggleAttribute("submit-on-empty-suggestions", value);
  }

  get submitOnEnter(): "always" | "desktop" | "never" {
    const value = this.getAttribute("submit-on-enter");
    return value === "desktop" || value === "never" ? value : "always";
  }
  set submitOnEnter(value: "always" | "desktop" | "never") {
    this.setAttribute("submit-on-enter", value);
  }

  get tokenVariant(): "default" | "chip" {
    return this.getAttribute("token-variant") === "chip" ? "chip" : "default";
  }
  set tokenVariant(value: "default" | "chip") {
    this.setAttribute("token-variant", value);
  }

  get name(): string | null {
    return this.getAttribute("name");
  }
  set name(value: string | null) {
    writeAttribute(this, "name", value);
  }

  /** The caret or the start of the selection, counted in the draft's text. */
  get selectionStart(): number | null {
    const selection = this.#input && readSelection(this.#input);
    return selection && Math.min(selection.anchor, selection.focus);
  }
  get selectionEnd(): number | null {
    const selection = this.#input && readSelection(this.#input);
    return selection && Math.max(selection.anchor, selection.focus);
  }
  setSelectionRange(start: number, end: number): void {
    if (!this.#input) return;
    restoreSelection(this.#input, { anchor: start, focus: end });
    this.#updateQuery();
  }

  override focus(options?: FocusOptions): void {
    this.#input?.focus(options);
  }

  submit(): void {
    if (!this.canSubmit) return;
    if (this.#frame instanceof HTMLFormElement) this.#frame.requestSubmit();
    else this.#send();
  }

  reset(): void {
    this.#lastSelection = null;
    this.#history = newHistory(this.defaultValue);
    this.#dismiss();
    this.#change(this.defaultValue, "reset");
  }

  /** Types a trigger at the caret, which opens its suggestions. */
  insertTrigger(character: string): void {
    const input = this.#input;
    if (
      !input ||
      input instanceof HTMLTextAreaElement ||
      !this.#editable ||
      !this.#triggers.some((trigger) => trigger.character === character)
    ) {
      return;
    }
    const text = getComposerText(readValue(input));
    const selection = readSelection(input) ??
      this.#lastSelection ?? { anchor: text.length, focus: text.length };
    input.focus({ preventScroll: true });
    restoreSelection(input, selection);
    const start = Math.min(selection.anchor, selection.focus);
    const end = Math.max(selection.anchor, selection.focus);
    const prefix = /\S$/u.test(text.slice(0, start)) ? " " : "";
    const suffix = /^\S/u.test(text.slice(end)) ? " " : "";
    this.#pendingInput = { type: "trigger", selection: readSelection(input) };
    insertText(input, `${prefix}${character}${suffix}`);
    if (suffix) {
      const caret = start + prefix.length + character.length;
      restoreSelection(input, { anchor: caret, focus: caret });
    }
    this.#publish();
    this.#lastSelection = readSelection(input);
  }

  connectedCallback(): void {
    this.#listeners = new AbortController();
    const { signal } = this.#listeners;
    const connect = (): void => this.#connect(signal);
    // While the page loads, the parser has not reached the parts inside yet.
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", connect, {
        once: true,
        signal,
      });
    } else {
      connect();
    }
  }

  disconnectedCallback(): void {
    this.#listeners?.abort();
    this.#sizes?.disconnect();
    cancelAnimationFrame(this.#measureFrame);
    this.#measureFrame = 0;
  }

  attributeChangedCallback(name: string): void {
    if (name === "token-variant") this.#renderTokens();
    if ((this.disabled || this.readOnly) && this.#query) this.#setQuery(null);
    this.#update();
  }

  #connect(signal: AbortSignal): void {
    const frame = this.querySelector<HTMLElement>('[data-slot="composer"]');
    const input = this.querySelector<HTMLElement>(
      ':is(coss-composer-input, [data-slot="composer-input"])',
    );
    if (!frame || !input) return;
    this.#frame = frame;
    this.#input = input;
    // A swipe that starts here does not drag a drawer.
    frame.setAttribute("data-drawer-no-drag", "");
    this.#defaultValue ??= normalizeValue(readValue(input));
    this.#setValue(this.#value ?? this.#defaultValue);
    this.#listen(frame, input, signal);
    this.#observe(frame, input, signal);
    this.#render();
    this.#measure();
  }

  #listen(frame: HTMLElement, input: HTMLElement, signal: AbortSignal): void {
    // Listening here instead of on the input lets a page handle an event on the input first.
    const listen = <K extends keyof HTMLElementEventMap>(
      type: K,
      handle: (event: HTMLElementEventMap[K]) => void,
    ): void => {
      this.addEventListener(
        type,
        (event) => {
          if (!event.defaultPrevented && input.contains(event.target as Node))
            handle(event);
        },
        { signal },
      );
    };
    listen("keydown", (event) => this.#onKeyDown(event));
    listen("keyup", () => this.#updateQuery());
    listen("click", () => this.#updateQuery());
    listen("input", () => {
      this.#scheduleMeasure();
      if (!this.#ignoreCompositionInput) this.#publish();
    });
    listen("compositionstart", () => this.#onCompositionStart(input));
    listen("compositionend", () => this.#onCompositionEnd());
    if (!(input instanceof HTMLTextAreaElement)) {
      listen("beforeinput", (event) => this.#onBeforeInput(event, input));
      listen("copy", (event) => void this.#copy(event, input));
      listen("cut", (event) => this.#onCut(event, input));
      listen("paste", (event) => this.#onPaste(event, input));
      listen("drop", (event) => this.#onDrop(event, input));
    }

    input.addEventListener(
      "focus",
      () => {
        // Safari scrolls the page to an empty editor's caret unless the caret is set first.
        if (
          !(input instanceof HTMLTextAreaElement) &&
          this.#editable &&
          !readValue(input).length
        ) {
          document.getSelection()?.setBaseAndExtent(input, 0, input, 0);
        }
        this.#updateQuery();
      },
      { signal },
    );
    input.addEventListener(
      "blur",
      () => {
        this.#lastSelection = readSelection(input) ?? this.#lastSelection;
        this.#dismissedQuery = null;
        this.#setQuery(null);
      },
      { signal },
    );
    document.addEventListener(
      "selectionchange",
      () => {
        if (this.#composing || !input.matches(":focus")) return;
        this.#lastSelection = readSelection(input);
        this.#updateQuery();
      },
      { signal },
    );

    const popover = this.querySelector("ui-popover");
    const content = this.querySelector("ui-popover-content");
    if (popover && content) this.#listenToPopup(popover, content, signal);

    const focusInput = (event: MouseEvent): void => {
      const target = event.target as Element;
      if (event.defaultPrevented || this.disabled || content?.contains(target))
        return;
      const control = target.closest(CONTROLS);
      if (control && control !== frame && frame.contains(control)) return;
      if (event.type === "mousedown") event.preventDefault();
      input.focus();
    };
    frame.addEventListener("mousedown", focusInput, { signal });
    frame.addEventListener("click", focusInput, { signal });

    const submitButton = (event: Event): Element | null =>
      (event.target as Element).closest("coss-composer-submit");
    const keepFocus = (event: MouseEvent): void => {
      if (
        event.button === 0 &&
        submitButton(event) &&
        input.matches(":focus")
      ) {
        event.preventDefault();
      }
    };
    frame.addEventListener("pointerdown", keepFocus, { signal });
    frame.addEventListener("mousedown", keepFocus, { signal });
    frame.addEventListener(
      "click",
      (event) => {
        if (event.defaultPrevented || !submitButton(event)) return;
        event.preventDefault();
        this.submit();
      },
      { signal },
    );
    frame.addEventListener(
      "submit",
      (event) => {
        if (event.target !== frame) return;
        // This element has a submit event of its own, which carries the draft.
        event.stopPropagation();
        if (event.defaultPrevented) return;
        event.preventDefault();
        this.#send();
      },
      { signal },
    );
    frame.closest("form")?.addEventListener(
      "reset",
      (event) => {
        queueMicrotask(() => {
          if (!event.defaultPrevented) this.reset();
        });
      },
      { signal },
    );
  }

  #listenToPopup(
    popover: HTMLElementTagNameMap["ui-popover"],
    content: HTMLElementTagNameMap["ui-popover-content"],
    signal: AbortSignal,
  ): void {
    popover.addEventListener(
      "openchange",
      (event) => {
        if (event.detail.value) return;
        this.#highlighted = undefined;
        this.#dismiss();
      },
      { signal },
    );
    const rowAt = (event: Event): HTMLButtonElement | null => {
      const el = (event.target as Element).closest<HTMLButtonElement>(
        '[data-slot="composer-item"]',
      );
      return el?.disabled ? null : el;
    };
    // A press in the popup leaves the focus in the input.
    content.addEventListener("mousedown", (event) => event.preventDefault(), {
      signal,
    });
    content.addEventListener(
      "pointermove",
      (event) => {
        const row = rowAt(event);
        if (!row || row.value === this.#highlightedItem?.id) return;
        this.#highlighted = row.value;
        this.#update();
      },
      { signal },
    );
    content.addEventListener(
      "click",
      (event) => {
        const row = rowAt(event);
        const item = this.#enabledItems.find(({ id }) => id === row?.value);
        if (item && !event.defaultPrevented) this.#select(item);
      },
      { signal },
    );
  }

  // Whether the draft can change now.
  get #editable(): boolean {
    return !this.#composing && !this.disabled && !this.readOnly;
  }

  #setValue(value: ComposerValue): void {
    const input = this.#input;
    this.#value =
      input instanceof HTMLTextAreaElement
        ? normalizeValue([{ type: "text", text: getComposerText(value) }])
        : normalizeValue(value);
    this.#update();
    if (!input || this.#composing) return;
    if (!equalValue(this.#history.current.value, this.#value)) {
      this.#lastSelection = null;
      this.#history = newHistory(this.#value);
    }
    if (equalValue(readValue(input), this.#value)) return;
    this.#write(this.#value);
    this.#dismissedQuery = null;
    this.#setQuery(null);
  }

  // Asks with an event that can be canceled, then takes the draft or puts the old one back.
  #change(
    value: ComposerValue,
    reason: ComposerEvents["valuechange"]["detail"]["reason"],
  ): void {
    const event = new CustomEvent("valuechange", {
      cancelable: true,
      detail: { reason, value },
    });
    this.#setValue(this.dispatchEvent(event) ? value : this.value);
  }

  #publish(reason: "input" | "selection" = "input"): void {
    const input = this.#input;
    if (!input || !this.#editable) return;
    const next = readValue(input);
    if (!(input instanceof HTMLTextAreaElement))
      this.#record(next, readSelection(input), reason);
    if (!equalValue(next, this.value)) this.#change(next, reason);
    this.#dismissedQuery = null;
    this.#updateQuery();
    this.#update();
  }

  // Adds an edit to the undo history. Typing in a row counts as one edit.
  #record(
    value: ComposerValue,
    selection: ComposerSelection | null,
    reason: string,
  ): void {
    const history = this.#history;
    const before = this.#pendingInput;
    this.#pendingInput = { type: "", selection: null };
    if (equalValue(history.current.value, value)) return;
    const now = Date.now();
    const continues =
      reason === "input" &&
      /^(insertText|deleteContentBackward|deleteContentForward)$/.test(
        before.type,
      ) &&
      history.inputType === before.type &&
      now - history.timestamp < 1000 &&
      before.selection?.anchor === history.current.selection?.anchor &&
      before.selection?.focus === history.current.selection?.focus;
    if (!continues)
      history.past.push({ ...history.current, selection: before.selection });
    if (history.past.length > 100) history.past.shift();
    history.future = [];
    history.current = { value, selection };
    history.inputType = before.type;
    history.timestamp = now;
  }

  #travel(direction: "undo" | "redo"): void {
    const input = this.#input;
    if (!input || input instanceof HTMLTextAreaElement || !this.#editable)
      return;
    const history = this.#history;
    const [source, destination] =
      direction === "undo"
        ? [history.past, history.future]
        : [history.future, history.past];
    const snapshot = source.pop();
    if (!snapshot) return;
    destination.push({
      value: readValue(input),
      selection: readSelection(input),
    });
    history.current = snapshot;
    history.inputType = "";
    this.#write(snapshot.value);
    restoreSelection(input, snapshot.selection);
    this.#change(snapshot.value, "history");
    this.#dismiss();
  }

  // Puts a draft in the input and keeps the selection at the same place in the text.
  #write(value: ComposerValue): void {
    const input = this.#input;
    if (!input) return;
    const selection = readSelection(input);
    if (input instanceof HTMLTextAreaElement)
      input.value = getComposerText(value);
    else input.replaceChildren(...this.#createNodes(value));
    restoreSelection(input, selection);
  }

  #createNodes(value: ComposerValue): Node[] {
    const nodes: Node[] = normalizeValue(value).map((part) =>
      part.type === "text"
        ? document.createTextNode(part.text)
        : this.#createToken(part),
    );
    if (getComposerText(value).endsWith("\n")) {
      // Browsers show a last empty line only with something on it.
      const placeholder = document.createElement("br");
      placeholder.dataset.composerPlaceholder = "";
      nodes.push(placeholder);
    }
    return nodes;
  }

  #createToken(token: ComposerTokenPart): HTMLElement {
    const el = document.createElement("span");
    el.setAttribute("contenteditable", "false");
    Object.assign(el.dataset, {
      composerToken: token.type,
      id: token.id,
      label: token.label,
      slot: "composer-token",
      trigger: token.trigger,
      type: token.type,
      variant: this.tokenVariant,
      ...(token.kind && { kind: token.kind }),
      ...(token.data !== undefined && { data: token.data }),
      ...(token.text !== undefined && { text: token.text }),
    });
    const label = document.createElement("span");
    label.dataset.slot = "composer-token-label";
    if (this.tokenVariant !== "chip") label.append(token.trigger);
    label.append(token.label);
    el.append(label);
    this.#renderToken?.(token, el);
    return el;
  }

  #renderTokens(): void {
    if (this.#value?.some((part) => part.type !== "text"))
      this.#write(this.#value);
  }

  #send(): void {
    if (!this.canSubmit) return;
    this.#dismiss();
    this.dispatchEvent(
      new CustomEvent("submit", { detail: { value: this.value } }),
    );
  }

  #onBeforeInput(event: InputEvent, input: HTMLElement): void {
    if (
      this.disabled ||
      this.readOnly ||
      event.inputType.startsWith("format")
    ) {
      event.preventDefault();
    } else if (
      event.inputType === "historyUndo" ||
      event.inputType === "historyRedo"
    ) {
      event.preventDefault();
      this.#travel(event.inputType === "historyUndo" ? "undo" : "redo");
    } else if (!this.#composing) {
      this.#pendingInput = {
        type: event.inputType,
        selection: readSelection(input),
      };
    }
  }

  #onCompositionStart(input: HTMLElement): void {
    this.#pendingInput = {
      type: "composition",
      selection: readSelection(input),
    };
    this.#composing = true;
    this.#compositionValue = this.value;
    this.#setQuery(null);
    this.#update();
  }

  #onCompositionEnd(): void {
    this.#composing = false;
    // Some browsers send one more input event for the text that is taken here.
    this.#ignoreCompositionInput = true;
    queueMicrotask(() => {
      this.#ignoreCompositionInput = false;
    });
    if (equalValue(this.#compositionValue, this.value)) this.#publish();
    else this.#setValue(this.value);
    this.#update();
  }

  // Copies the selection as text and as a draft, and returns what it copied.
  #copy(event: ClipboardEvent, input: HTMLElement): Range | null {
    const range = selectedRange(input);
    if (!range || range.collapsed) return null;
    const content = document.createElement("div");
    content.append(range.cloneContents());
    const copied = readValue(content, false);
    event.clipboardData?.setData("text/plain", getComposerText(copied));
    event.clipboardData?.setData(CLIPBOARD_TYPE, JSON.stringify(copied));
    event.preventDefault();
    return range;
  }

  #onCut(event: ClipboardEvent, input: HTMLElement): void {
    const range = this.#copy(event, input);
    if (!range || !this.#editable) return;
    this.#pendingInput = { type: "cut", selection: readSelection(input) };
    range.deleteContents();
    this.#publish();
  }

  #onPaste(event: ClipboardEvent, input: HTMLElement): void {
    event.preventDefault();
    if (!this.#editable) return;
    this.#pendingInput = { type: "paste", selection: readSelection(input) };
    const draft = parseClipboard(
      event.clipboardData?.getData(CLIPBOARD_TYPE) ?? "",
    );
    if (draft) {
      const range = selectedRange(input);
      if (!range) return;
      const nodes = draft.map((part) =>
        part.type === "text" ? part.text : this.#createToken(part),
      );
      const content = document.createDocumentFragment();
      content.append(...nodes);
      range.deleteContents();
      range.insertNode(content);
      document.getSelection()?.collapse(range.endContainer, range.endOffset);
    } else {
      insertText(input, event.clipboardData?.getData("text/plain") ?? "");
    }
    this.#publish();
  }

  #onDrop(event: DragEvent, input: HTMLElement): void {
    event.preventDefault();
    const text = event.dataTransfer?.getData("text/plain");
    if (!text || !this.#editable) return;
    const root = input.getRootNode();
    const position = document.caretPositionFromPoint(
      event.clientX,
      event.clientY,
      {
        shadowRoots: root instanceof ShadowRoot ? [root] : [],
      },
    );
    if (!position || !input.contains(position.offsetNode)) return;
    const { offsetNode: node, offset } = position;
    const token = (
      node instanceof Element ? node : node.parentElement
    )?.closest("[data-composer-token]");
    if (token) {
      const after = document.createRange();
      after.setStartAfter(token);
      document
        .getSelection()
        ?.collapse(after.startContainer, after.startOffset);
    } else {
      document.getSelection()?.collapse(node, offset);
    }
    input.focus({ preventScroll: true });
    this.#pendingInput = { type: "drop", selection: readSelection(input) };
    insertText(input, text);
    this.#publish();
  }

  #onKeyDown(event: KeyboardEvent): void {
    if (this.#composing || event.isComposing || event.keyCode === 229) return;
    if (this.#open) this.#onSuggestionsKeyDown(event);
    if (event.defaultPrevented) return;

    const key = event.key.toLowerCase();
    if (
      !(this.#input instanceof HTMLTextAreaElement) &&
      (event.metaKey || event.ctrlKey) &&
      !event.altKey &&
      (key === "z" || (event.ctrlKey && key === "y"))
    ) {
      event.preventDefault();
      this.#travel(event.shiftKey || key === "y" ? "redo" : "undo");
      return;
    }
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      (this.submitOnEnter === "always" ||
        (this.submitOnEnter === "desktop" &&
          matchMedia("(pointer: fine)").matches))
    ) {
      event.preventDefault();
      this.submit();
    }
  }

  #onSuggestionsKeyDown(event: KeyboardEvent): void {
    const items = this.#enabledItems;
    const highlighted = this.#highlightedItem;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.#highlighted = undefined;
      this.#dismiss();
    } else if (
      event.key === "Tab" ||
      (event.key === "Enter" && event.shiftKey)
    ) {
      this.#dismiss();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!highlighted) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next =
        items[
          (items.indexOf(highlighted) + step + items.length) % items.length
        ];
      if (!next) return;
      this.#highlighted = next.id;
      this.#rows.get(next.id)?.el.scrollIntoView({ block: "nearest" });
      this.#update();
    } else if (event.key === "Enter") {
      if (!highlighted && this.submitOnEmptySuggestions) return;
      event.preventDefault();
      if (highlighted) this.#select(highlighted);
    }
  }

  get #trigger(): ComposerTrigger | undefined {
    return this.#triggers.find(
      (trigger) => trigger.character === this.#query?.character,
    );
  }

  // What matches the query. Kept until the query or the triggers change.
  get #suggestions(): Suggestions {
    const trigger = this.#trigger;
    const query = this.#query;
    if (
      !trigger ||
      !query ||
      this.status !== "ready" ||
      (trigger.itemsFor !== undefined && trigger.itemsFor !== query.text) ||
      (trigger.queryKey !== undefined && trigger.queryKey !== query.key)
    ) {
      return [];
    }
    this.#matches ??= filterItems(trigger, query.text);
    return this.#matches;
  }

  get #items(): ComposerItemValue[] {
    return this.#suggestions.flatMap(({ items }) => items);
  }

  get #enabledItems(): ComposerItemValue[] {
    return this.#items.filter((item) => !item.disabled);
  }

  get #highlightedItem(): ComposerItemValue | undefined {
    const items = this.#enabledItems;
    return items.find(({ id }) => id === this.#highlighted) ?? items[0];
  }

  get #open(): boolean {
    const query = this.#query;
    if (!query || !this.#editable) return false;
    if (query.spaceAfter) {
      return this.#items.some(({ label }) =>
        continuesPastQuery(label, query.text),
      );
    }
    return (
      this.#items.length > 0 ||
      !!this.#trigger?.showEmpty ||
      this.status !== "ready"
    );
  }

  #updateQuery(): void {
    const input = this.#input;
    const next =
      input &&
      !(input instanceof HTMLTextAreaElement) &&
      this.#editable &&
      this.#triggers.length > 0 &&
      input.matches(":focus")
        ? readQuery(input, this.#triggers)
        : null;
    if (next?.key !== this.#dismissedQuery) this.#dismissedQuery = null;
    this.#setQuery(next?.key === this.#dismissedQuery ? null : next);
  }

  #setQuery(query: ActiveQuery | null): void {
    if (this.#query?.key === query?.key) return;
    this.#query = query;
    this.#matches = null;
    this.#update();
  }

  // Closes the suggestions until something else is typed or the caret moves.
  #dismiss(): void {
    this.#dismissedQuery = this.#query?.key ?? null;
    this.#setQuery(null);
  }

  #select(item: ComposerItemValue): void {
    const input = this.#input;
    const query = this.#query;
    if (!input?.contains(query?.node ?? null) || !query || !this.#editable)
      return;
    this.#pendingInput = { type: "selection", selection: readSelection(input) };
    this.#highlighted = undefined;
    const { character, key, node, start, text } = query;
    node.deleteData(start, query.end - start);

    if (item.type === "action" && this.onAction) {
      document.getSelection()?.collapse(node, start);
      this.#publish("selection");
      this.#dismiss();
      this.onAction(item, { character, key, text });
      return;
    }

    const inserted =
      item.type === "text"
        ? document.createTextNode(item.text ?? item.label)
        : this.#createToken({
            type: item.type ?? "mention",
            id: item.id,
            label: item.label,
            trigger: character,
            ...(item.kind && { kind: item.kind }),
            ...(item.data !== undefined && { data: item.data }),
            ...(item.text !== undefined && { text: item.text }),
          });
    const rest = node.splitText(start);
    // One space follows it: the one that is there, or a new one.
    if (!/^\s/u.test(rest.data)) rest.insertData(0, " ");
    rest.before(inserted);
    input.focus({ preventScroll: true });
    document.getSelection()?.collapse(rest, 1);
    this.#publish("selection");
    this.#dismiss();
  }

  // Shows the state once the current code is done, so a few changes in a row show as one.
  #update(): void {
    if (this.#updating) return;
    this.#updating = true;
    queueMicrotask(() => {
      this.#updating = false;
      if (this.#query?.key !== this.#announcedQuery) this.#announceQuery();
      this.#render();
      this.#scheduleMeasure();
    });
  }

  // Comes before the suggestions show, so a page can set the items for what is typed.
  #announceQuery(): void {
    const query = this.#query;
    this.#announcedQuery = query?.key;
    const value = query && {
      character: query.character,
      key: query.key,
      text: query.text,
    };
    this.dispatchEvent(new CustomEvent("querychange", { detail: { value } }));
  }

  #render(): void {
    const frame = this.#frame;
    const input = this.#input;
    if (!frame || !input || !this.isConnected) return;
    const { disabled, readOnly } = this;
    frame.toggleAttribute("data-disabled", disabled);
    frame.toggleAttribute("data-readonly", readOnly);
    if (input instanceof HTMLTextAreaElement) {
      input.disabled = disabled;
      input.readOnly = readOnly;
    } else {
      writeAttribute(input, "contenteditable", String(!disabled && !readOnly));
      writeAttribute(input, "tabindex", disabled ? "-1" : "0");
      writeAttribute(input, "aria-disabled", disabled ? "true" : null);
      writeAttribute(input, "aria-readonly", readOnly ? "true" : null);
      input.toggleAttribute("data-empty", this.isEmpty && !this.#composing);
    }
    // A button that is not upgraded yet reads the state itself once it is.
    for (const submit of frame.querySelectorAll<ComposerSubmitElement>(
      "coss-composer-submit:defined",
    ))
      submit.update();
    this.#renderField(frame);
    if (!(input instanceof HTMLTextAreaElement))
      this.#renderSuggestions(frame, input);
  }

  // Puts the draft's text in the form's data.
  #renderField(frame: HTMLElement): void {
    const { name } = this;
    let field = frame.querySelector<HTMLInputElement>(
      '[data-slot="composer-field"]',
    );
    if (!name) {
      field?.remove();
      return;
    }
    if (!field) {
      field = document.createElement("input");
      field.type = "hidden";
      field.dataset.slot = "composer-field";
      frame.append(field);
    }
    field.name = name;
    field.value = this.text;
    field.disabled = this.disabled;
  }

  #renderSuggestions(frame: HTMLElement, input: HTMLElement): void {
    const popover = this.querySelector("ui-popover");
    const list = this.querySelector<HTMLElement>(
      ':is(coss-composer-list, [data-slot="composer-list"])',
    );
    const enabled = this.#triggers.length > 0 && this.#editable;
    const open = !!list && this.#open;
    const highlighted = open ? this.#highlightedItem : undefined;
    if (open) {
      list.id ||= `coss-composer-list-${++listCount}`;
      this.#renderList(list, highlighted);
    }
    if (popover && popover.open !== open) {
      if (open) {
        void popover.api.open({ anchor: frame });
        // The browser puts a hidden list back where it was scrolled to; coss starts at the top.
        list.closest('[data-slot="scroll-area-viewport"]')?.scrollTo(0, 0);
      } else popover.open = false;
    }
    writeAttribute(input, "aria-autocomplete", enabled ? "list" : null);
    writeAttribute(input, "aria-haspopup", enabled ? "listbox" : null);
    writeAttribute(input, "aria-controls", open ? list.id : null);
    writeAttribute(
      input,
      "aria-activedescendant",
      (highlighted && this.#rows.get(highlighted.id)?.el.id) ?? null,
    );
    this.#announce(open ? this.#enabledItems.length : 0);
  }

  #renderList(
    list: HTMLElement,
    highlighted: ComposerItemValue | undefined,
  ): void {
    const shown = new Set(this.#items.map(({ id }) => id));
    for (const id of this.#rows.keys())
      if (!shown.has(id)) this.#rows.delete(id);
    const nodes = this.#suggestions.flatMap(({ items, label }) => {
      const rows = items.map((item) =>
        this.#row(list, item, item === highlighted),
      );
      return label === undefined ? rows : [this.#group(list, label, rows)];
    });
    setChildren(list, nodes);
  }

  #row(
    list: HTMLElement,
    item: ComposerItemValue,
    highlighted: boolean,
  ): HTMLElement {
    let row = this.#rows.get(item.id);
    if (!row) {
      const el = document.createElement("button");
      el.type = "button";
      el.value = item.id;
      el.id = `${list.id}-${encodeURIComponent(item.id)}`;
      el.dataset.slot = "composer-item";
      el.setAttribute("role", "option");
      el.setAttribute("tabindex", "-1");
      row = { el, item };
      this.#rows.set(item.id, row);
      this.#fillRow(el, item);
    } else if (row.item !== item) {
      row.item = item;
      this.#fillRow(row.el, item);
    }
    writeAttribute(row.el, "aria-selected", String(highlighted));
    row.el.toggleAttribute("data-highlighted", highlighted);
    return row.el;
  }

  #fillRow(el: HTMLButtonElement, item: ComposerItemValue): void {
    el.disabled = !!item.disabled;
    el.toggleAttribute("data-disabled", !!item.disabled);
    writeAttribute(el, "aria-disabled", item.disabled ? "true" : null);
    el.textContent = item.label;
    this.renderItem?.(item, el);
  }

  #group(
    list: HTMLElement,
    label: string,
    rows: readonly HTMLElement[],
  ): HTMLElement {
    let group = this.#groups.get(label);
    if (!group) {
      const el = document.createElement("div");
      const heading = document.createElement("div");
      heading.id = `${list.id}-group-${this.#groups.size + 1}`;
      heading.dataset.slot = "composer-group-label";
      heading.textContent = label;
      el.dataset.slot = "composer-group";
      el.setAttribute("role", "group");
      el.setAttribute("aria-labelledby", heading.id);
      group = { el, heading };
      this.#groups.set(label, group);
    }
    setChildren(group.el, [group.heading, ...rows]);
    return group.el;
  }

  #announce(count: number): void {
    let el = this.querySelector<HTMLElement>(
      '[data-slot="composer-announcement"]',
    );
    if (!el) {
      el = document.createElement("span");
      el.dataset.slot = "composer-announcement";
      el.setAttribute("role", "status");
      el.setAttribute("aria-atomic", "true");
      this.append(el);
    }
    const text = count
      ? (this.getSuggestionsAnnouncement?.(count) ??
        `${count} suggestion${count === 1 ? "" : "s"} available. Use the up and down arrow keys to navigate.`)
      : "";
    if (el.textContent !== text) el.textContent = text;
  }

  #observe(frame: HTMLElement, input: HTMLElement, signal: AbortSignal): void {
    const schedule = (): void => this.#scheduleMeasure();
    this.#sizes = new ResizeObserver(schedule);
    this.#sizes.observe(input);
    this.#sizes.observe(frame);
    this.#controls.clear();
    window.addEventListener("resize", schedule, { signal });
    document.fonts.addEventListener("loadingdone", schedule, { signal });
  }

  #scheduleMeasure(): void {
    this.#measureFrame ||= requestAnimationFrame(() => {
      this.#measureFrame = 0;
      this.#measure();
    });
  }

  // Gives the row limits the real line height, and tells an adaptive layout when the draft needs
  // more than one line.
  #measure(): void {
    const frame = this.#frame;
    const input = this.#input;
    if (!frame || !input) return;
    // The groups of buttons, as the row around them has no box in one line.
    const controls = new Set(
      frame.querySelectorAll('[data-slot="composer-action-group"]'),
    );
    for (const el of this.#controls)
      if (!controls.has(el)) this.#sizes?.unobserve(el);
    for (const el of controls)
      if (!this.#controls.has(el)) this.#sizes?.observe(el);
    this.#controls = controls;

    const style = getComputedStyle(input);
    const lineHeight =
      Number.parseFloat(style.lineHeight) ||
      Number.parseFloat(style.fontSize) * 1.2;
    const padding =
      Number.parseFloat(style.paddingTop) +
      Number.parseFloat(style.paddingBottom);
    const scroller = input.closest<HTMLElement>("ui-scroll-area");
    for (const [property, value] of [
      ["--composer-line-height", `${lineHeight}px`],
      ["--composer-input-padding", `${padding}px`],
    ] as const) {
      if (scroller && scroller.style.getPropertyValue(property) !== value) {
        scroller.style.setProperty(property, value);
      }
    }
    if (frame.dataset.layout !== "adaptive" || !controls.size) {
      frame.removeAttribute("data-multiline");
      return;
    }
    if (Number.parseFloat(style.getPropertyValue("--composer-min-rows")) > 1) {
      frame.toggleAttribute("data-multiline", true);
      return;
    }
    // Measure at the narrow, one-line width even after the actions move below. This keeps the
    // layout from oscillating when full-width text fits one line.
    frame.removeAttribute("data-multiline");
    const minHeight = input.style.getPropertyValue("min-height");
    const priority = input.style.getPropertyPriority("min-height");
    input.style.setProperty("min-height", "0px", "important");
    const contentHeight = input.scrollHeight;
    if (minHeight) input.style.setProperty("min-height", minHeight, priority);
    else input.style.removeProperty("min-height");
    frame.toggleAttribute(
      "data-multiline",
      contentHeight > lineHeight * 1.5 + padding,
    );
  }
}

/** Wraps the send button. `disabled` locks this button only: Enter still sends the draft. */
export class ComposerSubmitElement extends BaseElement {
  static readonly observedAttributes = ["disabled"];

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }
  set disabled(value: boolean) {
    this.toggleAttribute("disabled", value);
  }

  connectedCallback(): void {
    this.setAttribute("data-slot", "composer-submit");
    this.update();
  }

  attributeChangedCallback(): void {
    this.update();
  }

  /** Locks the button while the draft cannot be sent. */
  update(): void {
    const locked = this.disabled || !this.closest("coss-composer")?.canSubmit;
    this.querySelector("ui-button, button")?.toggleAttribute(
      "disabled",
      locked,
    );
  }
}

defineElement("coss-composer-submit", ComposerSubmitElement);
defineElement("coss-composer", ComposerElement);

declare global {
  interface HTMLElementTagNameMap {
    "coss-composer": ComposerElement;
    "coss-composer-submit": ComposerSubmitElement;
  }
}
