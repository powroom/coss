// Formats what Oxfmt leaves alone: markup, in the examples (particles/*.html),
// the artwork, the html blocks of the docs and the templates of scripts, and
// long class lists, there and after @apply in the stylesheets.
//
// An element that holds other elements spans several lines; one that holds only
// text stays on one line while it fits.
//
//   bun scripts/format-markup.mjs           rewrites the files
//   bun scripts/format-markup.mjs --check   lists the files that need it
import { globSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "@babel/parser";

const WIDTH = 80;
// A class list that ends past this column continues on the next line.
const CLASS_WIDTH = 100;
const VOID = new Set([
  "area",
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
// Every space inside these counts, so they stay as written. "text" is SVG's. A
// chip of the Composer stands in its text.
const VERBATIM = new Set([
  "coss-composer-input",
  "pre",
  "script",
  "style",
  "text",
  "textarea",
]);
const KEEPS_SPACES =
  /data-slot="composer-token-|[\s":]whitespace-(?:pre(?:-line|-wrap)?|break-spaces)[\s"]/;
const isVerbatim = (name, tag) => VERBATIM.has(name) || KEEPS_SPACES.test(tag);
// These hold running text: a line break is added only where there is a space.
const RUNNING_TEXT = new Set([
  "a",
  "caption",
  "dd",
  "div",
  "dt",
  "em",
  "figcaption",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "kbd",
  "label",
  "legend",
  "li",
  "p",
  "small",
  "span",
  "strong",
  "td",
  "th",
  "coss-alert-description",
  "coss-card-description",
  "ui-alert-dialog-description",
  "ui-dialog-description",
  "ui-drawer-description",
  "ui-field-description",
  "ui-popover-description",
  "ui-toast-description",
]);
const FLEX = /(?:^|\s)(?:inline-)?(?:flex|grid)(?:\s|$)/;
// A `${}` of a template. The number points at its source.
const HOLE = /\uE000(\d+)\uE001/g;
const ONLY_HOLE = /^\s*\uE000\d+\uE001\s*$/;

const TOKEN =
  /<!--[\s\S]*?-->|<\/?[a-zA-Z][^\s/>]*(?:[^<>"']|"[^"]*"|'[^']*')*>|(?:[^<]|<(?![a-zA-Z/!]))+/g;

function tagName(tag) {
  return /^<\/?([^\s/>\uE000]+)/.exec(tag)[1].toLowerCase();
}

function parseTree(source, { drawing = false } = {}) {
  const root = { children: [] };
  const open = [root];
  TOKEN.lastIndex = 0;
  let match;
  let end = 0;
  while ((match = TOKEN.exec(source))) {
    if (match.index !== end)
      throw new Error(
        `cannot read ${JSON.stringify(source.slice(end, end + 60))}`,
      );
    end = TOKEN.lastIndex;
    const [token] = match;
    const parent = open.at(-1);
    if (token.startsWith("<!--")) {
      parent.children.push({ type: "comment", text: token });
    } else if (token.startsWith("</")) {
      if (open.length === 1 || parent.name !== tagName(token))
        throw new Error(`unexpected ${token}`);
      parent.close = token;
      open.pop();
    } else if (token.startsWith("<")) {
      const name = tagName(token);
      const node = { type: "element", name, tag: token, children: [] };
      parent.children.push(node);
      if (VOID.has(name) || token.endsWith("/>")) continue;
      const icon = name === "svg" && !drawing;
      if (icon || isVerbatim(name, token)) {
        const stop = source.toLowerCase().indexOf(`</${name}>`, end);
        if (stop < 0) throw new Error(`${token} is not closed`);
        const inner = source.slice(end, stop);
        const text = icon ? inner.replace(/\s*\n\s*/g, "") : inner;
        parent.children.pop();
        parent.children.push({
          type: icon ? "icon" : "verbatim",
          tag: token,
          text,
          close: `</${name}>`,
        });
        end = stop + name.length + 3;
        TOKEN.lastIndex = end;
      } else {
        open.push(node);
      }
    } else {
      parent.children.push({ type: "text", text: token });
    }
  }
  if (end !== source.length)
    throw new Error(
      `cannot read ${JSON.stringify(source.slice(end, end + 60))}`,
    );
  if (open.length > 1) throw new Error(`${open.at(-1).tag} is not closed`);
  return root.children;
}

function attributes(tag) {
  const body = tag.replace(/^<[^\s/>]+/, "").replace(/\s*\/?>$/, "");
  const parts =
    body.match(/(?:[^\s"'=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"']+))?)/g) ?? [];
  return parts.map((part) =>
    part.startsWith("class=") ? part.replace(/\s+/g, " ") : part,
  );
}

// Words on as few lines as fit, each line after the first behind `indent`.
function wrap(words, indent, start, width = (text) => text.length) {
  const lines = [""];
  for (const word of words) {
    const line = lines.at(-1);
    const column = lines.length === 1 ? start : indent.length;
    if (line && column + width(`${line} ${word}`) > WIDTH) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  return lines.join(`\n${indent}`);
}

function normalTag(tag) {
  const name = /^<[^\s/>]+/.exec(tag)[0];
  const parts = attributes(tag);
  let line = name;
  for (const part of parts)
    line +=
      tag.includes(`"${part}`) && part.startsWith("\uE000") ? part : ` ${part}`;
  return `${line}${tag.endsWith("/>") ? " />" : ">"}`;
}

const isBlank = (node) => node.type === "text" && !node.text.trim();
const isIcon = (node) => node.type === "icon";
const isElement = (node) => node.type === "element" || node.type === "verbatim";

/** @param {{ holes?: string[] }} options `holes` holds the source of each `${}`. */
function printer({ holes = [] }) {
  const show = (text) => text.replace(HOLE, (_, index) => holes[Number(index)]);
  const width = (text) =>
    Math.max(
      ...show(text)
        .split("\n")
        .map((line) => line.length),
    );

  // On one line, with every space that counts.
  const flat = (node) => {
    if (node.type === "text") return node.text.replace(/\s+/g, " ");
    if (node.type === "comment") return node.text;
    if (node.type === "icon" || node.type === "verbatim")
      return normalTag(node.tag) + node.text + node.close;
    return (
      normalTag(node.tag) +
      node.children.map(flat).join("") +
      (node.close ?? "")
    );
  };

  const attribute = (part, indent) => {
    if (
      !part.startsWith('class="') ||
      indent.length + width(part) <= CLASS_WIDTH
    )
      return part;
    return wrap(part.split(" "), `${indent}  `, indent.length, width);
  };

  const openTag = (node, indent, rest = 0) => {
    const tag = normalTag(node.tag);
    const parts = attributes(node.tag);
    const lines = parts.map((part) => attribute(part, `${indent}  `));
    const isWrapped = lines.some((line, i) => line !== parts[i]);
    if (
      !isWrapped &&
      (parts.length < 2 || indent.length + width(tag) + rest <= WIDTH)
    )
      return tag;
    const end = tag.endsWith("/>") ? "/>" : ">";
    return `${/^<[^\s/>]+/.exec(tag)[0]}\n${lines.map((line) => `${indent}  ${line}\n`).join("")}${indent}${end}`;
  };

  // Text and what stands in it, broken only at spaces.
  const fill = (children, indent) => {
    const words = [""];
    for (const child of children) {
      if (child.type !== "text") {
        words[words.length - 1] += flat(child);
        continue;
      }
      const [first, ...others] = child.text.split(/\s+/);
      words[words.length - 1] += first;
      words.push(...others);
    }
    const lines = [];
    for (const word of words.filter(Boolean)) {
      const line = lines.at(-1);
      if (
        line !== undefined &&
        indent.length + width(`${line} ${word}`) <= WIDTH
      )
        lines[lines.length - 1] += ` ${word}`;
      else lines.push(word);
    }
    return lines.map((line) => indent + line).join("\n");
  };

  const isRunningText = (node) => {
    if (
      !RUNNING_TEXT.has(node.name) ||
      FLEX.test(/\sclass="([^"]*)"/.exec(node.tag)?.[1] ?? "")
    )
      return false;
    // A `${}` set apart from its neighbours stands for an element.
    return node.children.some((child, i) => {
      if (child.type !== "text" || isBlank(child)) return false;
      if (child.text.replace(HOLE, "").trim()) return true;
      return (
        (i > 0 && !/^\s/.test(child.text)) ||
        (i < node.children.length - 1 && !/\s$/.test(child.text))
      );
    });
  };

  // `${}`s written under each other stand for elements.
  const hasHoleLines = (node) => {
    const lines = node.children.flatMap((child) =>
      child.type === "text" ? child.text.split("\n") : [],
    );
    return (
      lines.some((line) => ONLY_HOLE.test(line)) &&
      lines.filter((line) => line.trim()).length > 1
    );
  };

  const print = (node, indent) => {
    if (node.type === "comment") return indent + node.text;
    if (node.type === "icon") return indent + flat(node);
    if (node.type === "verbatim")
      return `${indent}${openTag(node, indent)}${node.text}${node.close}`;
    const children = node.children.filter((child) => !isBlank(child));
    if (!children.length)
      return `${indent}${openTag(node, indent, node.close?.length ?? 0)}${node.close ?? ""}`;
    const inner = `${indent}  `;
    const onlyText = !children.some(
      (child) => isElement(child) || isIcon(child),
    );
    if ((onlyText && !hasHoleLines(node)) || isRunningText(node)) {
      const edge = (text) => text.replace(/\s+/g, " ").trim();
      const line = `${normalTag(node.tag)}${edge(node.children.map(flat).join(""))}${node.close}`;
      if (indent.length + width(line) <= WIDTH) return indent + line;
      return `${indent}${openTag(node, indent)}\n${fill(node.children, inner)}\n${indent}${node.close}`;
    }
    return `${indent}${openTag(node, indent)}\n${list(node.children, inner)}\n${indent}${node.close}`;
  };

  // One child per line. A blank line between two of them stays.
  const list = (children, indent) => {
    const lines = [];
    let blank = false;
    let run = [];
    const flush = () => {
      const text = fill(run, indent);
      if (text) lines.push(text);
      run = [];
    };
    for (const child of children) {
      if (isBlank(child)) {
        blank = /\n\s*\n/.test(child.text);
        continue;
      }
      if (blank && lines.length) lines.push("");
      blank = false;
      if (child.type === "text") {
        // A `${}` that has a line of its own keeps it.
        for (const line of child.text.split("\n")) {
          if (ONLY_HOLE.test(line)) flush();
          run.push({ type: "text", text: `${line} ` });
          if (ONLY_HOLE.test(line)) flush();
        }
        flush();
        blank = /\n\s*\n\s*$/.test(child.text);
      } else {
        lines.push(print(child, indent));
      }
    }
    return lines.join("\n");
  };

  return { list, show };
}

/** Formats a piece of markup. */
export function formatHtml(source, { indent = "", holes, drawing } = {}) {
  const { list, show } = printer({ holes });
  return show(list(parseTree(source.trim(), { drawing }), indent));
}

/** Formats the class lists after @apply. */
export function formatCss(source) {
  return source.replace(
    /^([ \t]*)@apply\s+([^;]+);/gm,
    (_, indent, classes) => {
      // The first class stays beside @apply, as Oxfmt wants it.
      const [first, ...rest] = classes.trim().split(/\s+/);
      const words = [`@apply ${first}`, ...rest];
      const line = `${indent}${words.join(" ")};`;
      if (line.length <= CLASS_WIDTH) return line;
      return `${indent}${wrap(words, `${indent}  `, indent.length)};`;
    },
  );
}

// The templates of a script that hold markup: one element that holds others, or a list that starts on a new line.
export function formatTemplates(source) {
  const edits = [];
  const visit = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    if (node.type === "TemplateLiteral") {
      const text = source.slice(node.start + 1, node.end - 1);
      const newLine = /^\s*\n/.test(text);
      if (/^\s*<[a-z]/.test(text) || (newLine && /<[a-z][^>]*>/.test(text))) {
        const holes = [];
        let markup = "";
        let at = node.start + 1;
        for (const expression of node.expressions) {
          const start = source.lastIndexOf("${", expression.start);
          const end = source.indexOf("}", expression.end) + 1;
          markup += `${source.slice(at, start)}\uE000${holes.length}\uE001`;
          holes.push(source.slice(start, end));
          at = end;
        }
        // The lines of a long `${}` would lose their place.
        if (holes.some((hole) => hole.includes("\n"))) return;
        markup += source.slice(at, node.end - 1);
        const lineStart = source.lastIndexOf("\n", node.start) + 1;
        const base = /^\s*/.exec(source.slice(lineStart))[0];
        const roots = parseTree(markup.trim()).filter(
          (child) => !isBlank(child),
        );
        if (newLine) {
          edits.push([
            node.start + 1,
            node.end - 1,
            `\n${formatHtml(markup, { holes, indent: `${base}  ` })}\n${base}`,
          ]);
        } else if (
          roots.length === 1 &&
          (text.includes("\n") ||
            roots[0].children?.some((child) => child.type !== "text"))
        ) {
          edits.push([
            node.start + 1,
            node.end - 1,
            formatHtml(markup, { holes, indent: base }).trimStart(),
          ]);
        }
        return;
      }
    }
    for (const [key, value] of Object.entries(node))
      if (key !== "loc") visit(value);
  };
  visit(
    parse(source, { sourceType: "module", plugins: ["typescript"] }).program,
  );
  let out = source;
  for (const [start, end, text] of edits.sort((a, b) => b[0] - a[0]))
    out = out.slice(0, start) + text + out.slice(end);
  return out;
}

/** Formats the html blocks of a Markdown file. */
export function formatMarkdown(source) {
  return source.replace(
    /^([ \t]*)```html([^\n]*)\n([\s\S]*?)\n\1```/gm,
    (block, indent, info, code) => {
      if (/^\s*<!doctype/i.test(code)) return block;
      return `${indent}\`\`\`html${info}\n${formatHtml(code, { indent })}\n${indent}\`\`\``;
    },
  );
}

const FORMATS = [
  ["particles/*.html", (source) => `${formatHtml(source)}\n`],
  [
    "site/assets/art/**/*.html",
    (source) => `${formatHtml(source, { drawing: true })}\n`,
  ],
  ["{particles,site/lib,site/client}/*.ts", formatTemplates],
  ["{src/**,site/styles}/*.css", formatCss],
  ["{site/src/content/**/*.mdx,README.md,CONVENTIONS.md}", formatMarkdown],
];

function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const check = process.argv.includes("--check");
  const changed = [];
  let count = 0;
  for (const [pattern, format] of FORMATS) {
    for (const file of globSync(pattern, { cwd: root }).sort()) {
      count++;
      const path = join(root, file);
      const source = readFileSync(path, "utf8");
      let formatted;
      try {
        formatted = format(source);
      } catch (error) {
        throw new Error(`${file}: ${error.message}`, { cause: error });
      }
      if (formatted === source) continue;
      changed.push(file);
      if (!check) writeFileSync(path, formatted);
    }
  }
  if (check && changed.length) {
    console.error(
      `Run "bun run format". Not formatted:\n${changed.join("\n")}`,
    );
    process.exitCode = 1;
  } else {
    console.log(
      `format-markup: ${count} files, ${check ? "all formatted" : `${changed.length} changed`}`,
    );
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
