// A tiny HTML-string runtime for MDX: Eleventy's MDX integration evaluates
// MDX with a jsx runtime, and ours renders to static HTML strings at build
// time. No framework reaches the browser.

const htmlInstances = new WeakSet<object>();

class Html {
  readonly value: string;
  constructor(value: string) {
    this.value = value;
    htmlInstances.add(this);
  }
  toString(): string {
    return this.value;
  }
}

function isHtml(value: unknown): value is Html {
  return (
    typeof value === "object" && value !== null && htmlInstances.has(value)
  );
}

export function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function escAttr(value: unknown): string {
  return esc(value).replace(/"/g, "&quot;");
}

export type HtmlChild =
  | Html
  | string
  | number
  | boolean
  | null
  | undefined
  | HtmlChild[];

export function htmlOf(child: HtmlChild): string {
  if (child === null || child === undefined || typeof child === "boolean")
    return "";
  if (isHtml(child)) return child.value;
  if (Array.isArray(child)) return child.map((item) => htmlOf(item)).join("");
  return esc(child);
}

// Builder helpers compose trusted HTML strings; MDX children go through
// htmlOf (escaped text) instead.
export function rawHtml(child: HtmlChild): string {
  if (child === null || child === undefined || typeof child === "boolean")
    return "";
  if (isHtml(child)) return child.value;
  if (Array.isArray(child)) return child.map((item) => rawHtml(item)).join("");
  return String(child);
}

export function textOf(child: HtmlChild): string {
  if (child === null || child === undefined || typeof child === "boolean")
    return "";
  if (isHtml(child)) return child.value.replace(/<[^>]*>/g, "");
  if (Array.isArray(child)) return child.map((item) => textOf(item)).join("");
  return String(child);
}

export const Fragment = Symbol("Fragment");

const VOID_ELEMENTS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "source",
  "track",
  "wbr",
]);

export type MdxProps = Record<string, unknown> & {
  children?: HtmlChild;
};

export type MdxComponent = (props: MdxProps) => string;

function cssText(style: object): string {
  return Object.entries(style)
    .map(([key, value]) => {
      const name = key.replace(
        /[A-Z]/g,
        (letter) => `-${letter.toLowerCase()}`,
      );
      return `${name}:${String(value)}`;
    })
    .join(";");
}

const HTML_NAMES: Record<string, string> = {
  className: "class",
  htmlFor: "for",
};

// The attributes of an element, without those that are not for the page.
export function attrString(props: MdxProps, exclude: string[] = []): string {
  let out = "";
  for (const [key, value] of Object.entries(props)) {
    if (["children", "key", "ref", ...exclude].includes(key)) continue;
    if (key.startsWith("__")) continue;
    if (value === null || value === undefined || value === false) continue;
    const name = HTML_NAMES[key] ?? key;
    if (value === true) {
      out += ` ${name}`;
      continue;
    }
    let text = String(value);
    if (Array.isArray(value)) text = value.join(" ");
    else if (typeof value === "object") text = cssText(value);
    out += ` ${name}="${escAttr(text)}"`;
  }
  return out;
}

export function jsx(type: unknown, props: MdxProps = {}): Html {
  if (type === Fragment) return new Html(htmlOf(props.children));
  if (typeof type === "function") {
    const result: unknown = (type as MdxComponent)(props);
    return isHtml(result) ? result : new Html(String(result ?? ""));
  }
  if (typeof type === "string") {
    const attrs = attrString(props);
    if (VOID_ELEMENTS.has(type)) return new Html(`<${type}${attrs}>`);
    return new Html(`<${type}${attrs}>${htmlOf(props.children)}</${type}>`);
  }
  throw new Error(`Unsupported MDX element type: ${String(type)}`);
}

export const jsxs = jsx;
