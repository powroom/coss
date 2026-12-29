// Generates the plain CSS version of every particle: markup and script with
// each distinct Tailwind utility list replaced by one generated class, plus a
// stylesheet compiled by Tailwind's @apply against src/styles/reference.css.
// The classes are named coss-<particle>__<n>, so theme.css's base reset covers
// them in a project without preflight. Written to registry/coss/particles-css/
// at build time; the sources in particles/ are never touched.
import { compile, optimize } from "@tailwindcss/node";
import { parse } from "@babel/parser";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { formatHtml, formatTemplates } from "./format-markup.mjs";

const BANNER =
  "/*! coss-wc | MIT License | coss ui (c) 2025 coss.com and Origin UI | Tailwind CSS (c) Tailwind Labs, Inc. | Lucide (c) Lucide Icons and Contributors, ISC */\n";
// Established first in every generated stylesheet so the utilities layer sits
// after the coss-wc component layers (src/styles/theme.css) no matter where
// a project imports the file.
const LAYER_ORDER =
  "@layer ui-sdk, coss.theme, coss.base, coss.components, utilities;\n";

const isMember = (n) =>
  n?.type === "MemberExpression" || n?.type === "OptionalMemberExpression";
const isCall = (n) =>
  n?.type === "CallExpression" || n?.type === "OptionalCallExpression";
const isStringLit = (n) => n?.type === "StringLiteral";

function memberPropName(node) {
  if (!isMember(node)) return null;
  if (!node.computed) return node.property?.name ?? null;
  return node.property?.value ?? null;
}

function walk(node, cb, parent = null) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const child of node) walk(child, cb, parent);
    return;
  }
  if (node.type) cb(node, parent);
  for (const key of Object.keys(node)) {
    if (key === "loc" || key === "range" || key === "__clone") continue;
    walk(node[key], cb, node);
  }
}

function parseTs(source) {
  return parse(source, { sourceType: "module", plugins: ["typescript"] });
}

const splitTokens = (value) => value.split(/\s+/).filter(Boolean);

function unescapeCssIdent(text) {
  return text.replace(/\\([0-9a-fA-F]{1,6})\s?|\\(.)/gs, (_, hex, ch) =>
    hex ? String.fromCodePoint(parseInt(hex, 16)) : ch,
  );
}

// Class selectors inside a selector string, as [start, end, token] triples
// over the cooked string (start/end cover the leading dot).
function classSelectorsIn(selector) {
  const found = [];
  const re = /\.((?:\\[0-9a-fA-F]{1,6}\s?|\\. |[\w-])+)/g;
  let m;
  while ((m = re.exec(selector)))
    found.push([m.index, m.index + m[0].length, unescapeCssIdent(m[1])]);
  return found;
}

function encodeString(cooked, quote) {
  return cooked.replace(/\\/g, "\\\\").replaceAll(quote, `\\${quote}`);
}

function encodeTemplate(cooked) {
  return cooked
    .replace(/\\/g, "\\\\")
    .replaceAll("`", "\\`")
    .replaceAll("${", "\\${");
}

// Generated classes for one particle, numbered in registration (source) order.
class ClassRegistry {
  constructor(name) {
    this.name = name;
    this.byKey = new Map();
    this.order = [];
  }
  genForList(utils) {
    if (utils.length === 0) return null;
    const key = utils.join("\u0001");
    const existing = this.byKey.get(key);
    if (existing) return existing.name;
    const entry = {
      name: `coss-${this.name}__${this.order.length + 1}`,
      utils: [...utils],
    };
    this.byKey.set(key, entry);
    this.order.push(entry);
    return entry.name;
  }
  genForToken(token) {
    return this.genForList([token]);
  }
  entryForList(utils) {
    const name = this.genForList(utils);
    return name ? this.byKey.get(utils.join("\u0001")) : null;
  }
  listsContaining(token) {
    return this.order.filter((e) => e.utils.includes(token));
  }
  // [genWithToken, genWithoutToken] pairs for every list holding the token
  // beside others; genWithoutToken is "" when nothing remains.
  swapsForToken(token) {
    const swaps = [];
    for (const entry of this.listsContaining(token)) {
      if (entry.utils.length < 2) continue;
      const rest = entry.utils.filter((t) => t !== token);
      swaps.push([entry.name, this.genForList(rest) ?? ""]);
    }
    return swaps;
  }
}

// Static tracing of the string values a class-context expression can hold,
// so dynamic values (a colour from a data table, a spread of class names)
// can be mapped to generated classes at runtime. Returns null when the
// values cannot be enumerated from the file itself.
class Tracer {
  constructor(ast) {
    this.bindings = new Map(); // name -> init nodes
    this.functions = new Map(); // name -> { params, node }
    this.callSites = new Map(); // fn name -> arg node lists
    walk(ast, (node) => {
      if (
        node.type === "VariableDeclarator" &&
        node.id?.type === "Identifier" &&
        node.init
      ) {
        const list = this.bindings.get(node.id.name) ?? [];
        list.push(node.init);
        this.bindings.set(node.id.name, list);
        if (
          node.init.type === "ArrowFunctionExpression" ||
          node.init.type === "FunctionExpression"
        ) {
          this.functions.set(node.id.name, {
            params: node.init.params.map((p) => p.name),
            node: node.init,
          });
        }
      }
      if (node.type === "FunctionDeclaration" && node.id) {
        this.functions.set(node.id.name, {
          params: node.params.map((p) => p.name),
          node,
        });
      }
      if (
        node.type === "AssignmentExpression" &&
        node.left?.type === "Identifier" &&
        node.operator === "="
      ) {
        const list = this.bindings.get(node.left.name) ?? [];
        list.push(node.right);
        this.bindings.set(node.left.name, list);
      }
      if (isCall(node) && node.callee?.type === "Identifier") {
        const list = this.callSites.get(node.callee.name) ?? [];
        list.push(node.arguments);
        this.callSites.set(node.callee.name, list);
      }
      if (
        node.type === "ForOfStatement" &&
        node.left?.type === "VariableDeclaration"
      ) {
        for (const decl of node.left.declarations) {
          if (decl.id?.type === "Identifier") {
            const list = this.bindings.get(decl.id.name) ?? [];
            list.push(node.right);
            this.bindings.set(decl.id.name, list);
          }
        }
      }
    });
  }
  isUndefinedLike(node) {
    return (
      (node?.type === "Identifier" && node.name === "undefined") ||
      node?.type === "NullLiteral" ||
      (node?.type === "UnaryExpression" && node.operator === "void")
    );
  }
  // String or prop values of a named function's return expressions.
  traceFunctionCall(name, prop, seen) {
    const def = this.functions.get(name);
    if (!def || seen.has(`fn:${name}`)) return null;
    const next = new Set(seen).add(`fn:${name}`);
    const returns = [];
    const collect = (node) => {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) return node.forEach(collect);
      if (node.type === "ReturnStatement" && node.argument)
        returns.push(node.argument);
      if (
        node.type === "ArrowFunctionExpression" ||
        node.type === "FunctionExpression" ||
        node.type === "FunctionDeclaration"
      ) {
        if (node !== def.node) return;
      }
      for (const key of Object.keys(node)) {
        if (key === "loc") continue;
        collect(node[key]);
      }
    };
    if (def.node.body?.type === "BlockStatement") collect(def.node.body);
    else if (def.node.body) returns.push(def.node.body);
    if (!returns.length) return null;
    const out = new Set();
    for (const expr of returns) {
      const values = prop
        ? this.tracePropStrings(expr, prop, next)
        : this.traceStrings(expr, next);
      if (!values) return null;
      values.forEach((v) => out.add(v));
    }
    return out;
  }
  paramValues(name, seen) {
    for (const [fn, def] of this.functions) {
      const index = def.params.indexOf(name);
      if (index < 0) continue;
      const out = new Set();
      for (const args of this.callSites.get(fn) ?? []) {
        if (!args[index]) return null;
        const values = this.traceStrings(args[index], seen);
        if (!values) return null;
        values.forEach((v) => out.add(v));
      }
      return out;
    }
    return null;
  }
  traceStrings(node, seen = new Set()) {
    if (!node) return null;
    switch (node.type) {
      case "StringLiteral":
        return new Set([node.value]);
      case "TemplateLiteral":
        if (node.expressions.length) return null;
        return new Set([node.quasis.map((q) => q.value.cooked).join("")]);
      case "Identifier": {
        if (seen.has(node.name)) return null;
        const next = new Set(seen).add(node.name);
        const fromParams = this.paramValues(node.name, next);
        if (fromParams) return fromParams;
        const inits = this.bindings.get(node.name);
        if (!inits?.length) return null;
        const out = new Set();
        for (const init of inits) {
          const values = this.traceStrings(init, next);
          if (!values) return null;
          values.forEach((v) => out.add(v));
        }
        return out;
      }
      case "ConditionalExpression": {
        const a = this.isUndefinedLike(node.consequent)
          ? new Set()
          : this.traceStrings(node.consequent, seen);
        const b = this.isUndefinedLike(node.alternate)
          ? new Set()
          : this.traceStrings(node.alternate, seen);
        if (!a || !b) return null;
        return new Set([...a, ...b]);
      }
      case "CallExpression":
      case "OptionalCallExpression":
        return node.callee?.type === "Identifier"
          ? this.traceFunctionCall(node.callee.name, null, seen)
          : null;
      case "LogicalExpression": {
        const a = this.traceStrings(node.left, seen);
        const b = this.traceStrings(node.right, seen);
        if (!b) return null;
        return new Set([...(a ?? []), ...b]);
      }
      case "BinaryExpression": {
        if (node.operator !== "+") return null;
        const a = this.traceStrings(node.left, seen);
        const b = this.traceStrings(node.right, seen);
        if (!a || !b || a.size * b.size > 64) return null;
        const out = new Set();
        for (const x of a) for (const y of b) out.add(x + y);
        return out;
      }
      case "TSAsExpression":
      case "TSSatisfiesExpression":
        return this.traceStrings(node.expression, seen);
      case "MemberExpression":
      case "OptionalMemberExpression":
        return node.computed
          ? this.traceIndexedStrings(node.object, seen)
          : this.tracePropStrings(node.object, node.property?.name, seen);
      default:
        return null;
    }
  }
  traceIndexedStrings(object, seen) {
    // record[key] or array[index]: every string the container can yield.
    if (!object) return null;
    if (object.type === "Identifier") {
      const out = new Set();
      for (const init of this.bindings.get(object.name) ?? []) {
        const values = this.traceContainerStrings(init, seen);
        if (!values) return null;
        values.forEach((v) => out.add(v));
      }
      return out.size ? out : null;
    }
    return this.traceContainerStrings(object, seen);
  }
  traceContainerStrings(node, seen) {
    if (node.type === "ArrayExpression") {
      const out = new Set();
      for (const el of node.elements) {
        const values = el ? this.traceStrings(el, seen) : null;
        if (!values) return null;
        values.forEach((v) => out.add(v));
      }
      return out;
    }
    if (node.type === "ObjectExpression") {
      const out = new Set();
      for (const prop of node.properties) {
        if (prop.type !== "ObjectProperty") return null;
        const values = this.traceStrings(prop.value, seen);
        if (!values) return null;
        values.forEach((v) => out.add(v));
      }
      return out;
    }
    if (node.type === "Identifier") return this.traceIndexedStrings(node, seen);
    return null;
  }
  tracePropStrings(object, prop, seen = new Set()) {
    if (!object || !prop) return null;
    switch (object.type) {
      case "ObjectExpression": {
        const entry = object.properties.find(
          (p) =>
            p.type === "ObjectProperty" &&
            (p.key?.name === prop || p.key?.value === prop),
        );
        return entry ? this.traceStrings(entry.value, seen) : null;
      }
      case "ArrayExpression": {
        const out = new Set();
        for (const el of object.elements) {
          const values = el ? this.tracePropStrings(el, prop, seen) : null;
          if (!values) return null;
          values.forEach((v) => out.add(v));
        }
        return out;
      }
      case "Identifier": {
        if (seen.has(`prop:${object.name}`)) return null;
        const next = new Set(seen).add(`prop:${object.name}`);
        for (const [fn, def] of this.functions) {
          const index = def.params.indexOf(object.name);
          if (index < 0) continue;
          const out = new Set();
          let ok = true;
          for (const args of this.callSites.get(fn) ?? []) {
            const values = args[index]
              ? this.tracePropStrings(args[index], prop, next)
              : null;
            if (!values) {
              ok = false;
              break;
            }
            values.forEach((v) => out.add(v));
          }
          return ok ? out : null;
        }
        const out = new Set();
        for (const init of this.bindings.get(object.name) ?? []) {
          const values = this.tracePropStrings(init, prop, next);
          if (!values) return null;
          values.forEach((v) => out.add(v));
        }
        return out.size ? out : null;
      }
      case "MemberExpression":
      case "OptionalMemberExpression":
        return object.computed
          ? this.traceRecordProp(object, prop, seen)
          : null;
      case "CallExpression":
      case "OptionalCallExpression": {
        // arr.find(...) and similar: props of the array's entries.
        if (isMember(object.callee) && object.callee.object) {
          return this.tracePropStrings(object.callee.object, prop, seen);
        }
        if (object.callee?.type === "Identifier")
          return this.traceFunctionCall(object.callee.name, prop, seen);
        return null;
      }
      case "ConditionalExpression": {
        const a = this.isUndefinedLike(object.consequent)
          ? new Set()
          : this.tracePropStrings(object.consequent, prop, seen);
        const b = this.isUndefinedLike(object.alternate)
          ? new Set()
          : this.tracePropStrings(object.alternate, prop, seen);
        if (!a || !b) return null;
        return new Set([...a, ...b]);
      }
      case "TSAsExpression":
      case "TSSatisfiesExpression":
        return this.tracePropStrings(object.expression, prop, seen);
      default:
        return null;
    }
  }
  traceRecordProp(member, prop, seen) {
    // member is container[key]; take prop from every record in the container.
    const container = member.object;
    const collect = (node) => {
      if (node.type === "ObjectExpression") {
        // A record of records: the prop of every entry.
        const out = new Set();
        for (const entry of node.properties) {
          if (entry.type !== "ObjectProperty") return null;
          const values = this.tracePropStrings(entry.value, prop, seen);
          if (!values) return null;
          values.forEach((v) => out.add(v));
        }
        return out;
      }
      if (node.type === "Identifier") {
        const out = new Set();
        for (const init of this.bindings.get(node.name) ?? []) {
          const values = collect(init);
          if (!values) return null;
          values.forEach((v) => out.add(v));
        }
        return out;
      }
      return null;
    };
    return collect(container);
  }
  // String values of an array used with spread into classList calls.
  traceArrayStrings(node, seen = new Set()) {
    if (node?.type === "Identifier") {
      const out = new Set();
      for (const init of this.bindings.get(node.name) ?? []) {
        const values = this.traceArrayStrings(init, seen);
        if (!values) return null;
        values.forEach((v) => out.add(v));
      }
      return out.size ? out : null;
    }
    if (node?.type === "ArrayExpression") {
      const out = new Set();
      for (const el of node.elements) {
        const values = el ? this.traceStrings(el, seen) : null;
        if (!values) return null;
        values.forEach((v) => out.add(v));
      }
      return out;
    }
    return this.traceStrings(node, seen);
  }
}

// Rewrites one particle (html + optional script). Registration of every
// generated class happens before any rewriting, in source order: the html
// first, then the script's class contexts by position.
class ParticleProcessor {
  constructor({ name, html, scriptSource, utilities, warnings }) {
    this.name = name;
    this.html = html;
    this.scriptSource = scriptSource;
    this.utilities = utilities;
    this.warnings = warnings;
    this.notes = [];
    this.registry = new ClassRegistry(name);
    this.tracedValues = new Set();
    this.edits = [];
    this.usesClassHelper = false;
    this.usesSwapHelpers = false;
    this.swapTokens = new Map(); // generated token -> swaps
    this.ast = scriptSource ? parseTs(scriptSource) : null;
    this.tracer = this.ast ? new Tracer(this.ast) : null;
    this.contexts = []; // {kind, node, inner?} in source order
    this.stringNodes = [];
  }
  warn(message) {
    this.warnings.push(`${this.name}: ${message}`);
  }
  note(message) {
    this.notes.push(`${this.name}: ${message}`);
  }
  isUtil(token) {
    return this.utilities.has(token);
  }
  utilsOf(tokens) {
    return tokens.filter((t) => this.isUtil(t));
  }
  // Registers a traced runtime value's classes and remembers the value for
  // the lookup map emitted into the generated script.
  registerTracedValues(values) {
    for (const value of values) {
      this.tracedValues.add(value);
      const tokens = splitTokens(value);
      const utils = this.utilsOf(tokens);
      if (utils.length && utils.length === tokens.length)
        this.registry.genForList(utils);
      for (const token of utils) this.registry.genForToken(token);
    }
  }
  traceOrWarn(node, what) {
    const values = this.tracer.traceStrings(node);
    if (!values) {
      this.warn(
        `cannot trace ${what} values statically: ${this.scriptSource.slice(node.start, node.end).slice(0, 80)}`,
      );
      return new Set();
    }
    return values;
  }
  collectContexts() {
    const contexts = this.contexts;
    walk(this.ast, (node) => {
      // el.className = <class context>
      if (
        node.type === "AssignmentExpression" &&
        isMember(node.left) &&
        !node.left.computed &&
        node.left.property?.name === "className"
      ) {
        contexts.push({ kind: "className", node, expr: node.right });
      }
      // el.classList.add/remove/toggle/replace/contains(...)
      if (
        isCall(node) &&
        isMember(node.callee) &&
        isMember(node.callee.object) &&
        memberPropName(node.callee.object) === "classList"
      ) {
        contexts.push({
          kind: "classList",
          node,
          method: node.callee.property?.name,
        });
      }
      // el.setAttribute("class", <class context>)
      if (
        isCall(node) &&
        isMember(node.callee) &&
        node.callee.property?.name === "setAttribute" &&
        isStringLit(node.arguments[0]) &&
        node.arguments[0].value === "class"
      ) {
        contexts.push({ kind: "setClass", node, expr: node.arguments[1] });
      }
      // root.querySelector(".token") and friends
      if (
        isCall(node) &&
        isMember(node.callee) &&
        [
          "querySelector",
          "querySelectorAll",
          "closest",
          "matches",
          "matchesAll",
        ].includes(node.callee.property?.name) &&
        node.arguments[0]
      ) {
        contexts.push({ kind: "selector", node, arg: node.arguments[0] });
      }
      if (isStringLit(node) || node.type === "TemplateLiteral")
        this.stringNodes.push(node);
    });
    contexts.sort((a, b) => a.node.start - b.node.start);
  }
  insideContext(node) {
    return this.contexts.some(
      (c) => node.start >= c.node.start && node.end <= c.node.end,
    );
  }
  freeStrings() {
    return this.stringNodes.filter((n) => !this.insideContext(n));
  }
  // Registers every generated class a class-context expression can produce.
  registerClassExpr(node) {
    if (!node) return;
    switch (node.type) {
      case "StringLiteral": {
        const utils = this.utilsOf(splitTokens(node.value));
        if (utils.length) this.registry.genForList(utils);
        return;
      }
      case "TemplateLiteral":
        for (const quasi of node.quasis) {
          const utils = this.utilsOf(splitTokens(quasi.value.cooked));
          if (utils.length) this.registry.genForList(utils);
        }
        for (const expr of node.expressions) this.registerClassExpr(expr);
        return;
      case "ConditionalExpression":
        this.registerClassExpr(node.consequent);
        this.registerClassExpr(node.alternate);
        return;
      case "LogicalExpression":
        if (node.operator === "&&") this.registerClassExpr(node.right);
        else {
          this.registerClassExpr(node.left);
          this.registerClassExpr(node.right);
        }
        return;
      case "BinaryExpression":
        if (node.operator === "+") {
          this.registerClassExpr(node.left);
          this.registerClassExpr(node.right);
        } else
          this.registerTracedValues(this.traceOrWarn(node, "class expression"));
        return;
      case "TSAsExpression":
      case "TSSatisfiesExpression":
        this.registerClassExpr(node.expression);
        return;
      default:
        this.registerTracedValues(this.traceOrWarn(node, "class expression"));
    }
  }
  registerFromContexts() {
    // One registration pass in source order across class contexts and the
    // remaining markup strings, so numbering follows the source.
    const tasks = [];
    for (const ctx of this.contexts)
      tasks.push({
        start: ctx.node.start,
        run: () => this.registerContext(ctx),
      });
    for (const node of this.freeStrings()) {
      tasks.push({
        start: node.start,
        run: () =>
          isStringLit(node)
            ? this.registerStringClassAttrs(node.value)
            : this.registerTemplateClassAttrs(node),
      });
    }
    tasks.sort((a, b) => a.start - b.start);
    for (const task of tasks) task.run();
  }
  registerContext(ctx) {
    if (ctx.kind === "className" || ctx.kind === "setClass")
      this.registerClassExpr(ctx.expr);
    if (ctx.kind !== "classList") return;
    ctx.node.arguments.forEach((arg, index) => {
      // toggle's second argument is the force flag, not a class.
      if (ctx.method === "toggle" && index > 0) return;
      const value = arg.type === "SpreadElement" ? arg.argument : arg;
      if (isStringLit(value)) {
        for (const token of splitTokens(value.value))
          if (this.isUtil(token)) this.registry.genForToken(token);
      } else if (arg.type === "SpreadElement") {
        const values = this.tracer.traceArrayStrings(value);
        if (!values)
          this.warn(
            `cannot trace spread classList argument: ${this.scriptSource.slice(value.start, value.end).slice(0, 80)}`,
          );
        else this.registerTracedValues(values);
      } else {
        this.registerTracedValues(
          this.traceOrWarn(value, `classList.${ctx.method} argument`),
        );
      }
    });
  }
  registerStringClassAttrs(cooked) {
    for (const value of classAttrValues(cooked)) {
      const utils = this.utilsOf(splitTokens(value));
      if (utils.length) this.registry.genForList(utils);
    }
  }
  registerTemplateClassAttrs(node) {
    for (const segment of templateAttrSegments(node)) {
      if (segment.whole !== null) {
        const utils = this.utilsOf(splitTokens(segment.whole));
        if (utils.length) this.registry.genForList(utils);
      } else {
        for (const fragment of segment.fragments) {
          const utils = this.utilsOf(splitTokens(fragment.cooked));
          if (utils.length) this.registry.genForList(utils);
        }
        for (const expr of segment.expressions) this.registerClassExpr(expr);
      }
    }
  }
  rewriteClassValue(cooked) {
    const tokens = splitTokens(cooked);
    const utils = this.utilsOf(tokens);
    if (!utils.length) return cooked;
    const gen = this.registry.genForList(utils);
    const out = [];
    let placed = false;
    for (const token of tokens) {
      if (this.isUtil(token)) {
        if (!placed) {
          out.push(gen);
          placed = true;
        }
      } else out.push(token);
    }
    // Keep boundary whitespace: a fragment beside an interpolation must not
    // fuse its generated class with the neighbouring runtime value.
    const lead = /^\s/.test(cooked) ? " " : "";
    const trail = /\s$/.test(cooked) ? " " : "";
    return `${lead}${out.join(" ")}${trail}`;
  }
  edit(start, end, text) {
    this.edits.push({ start, end, text });
  }
  editStringLiteral(node, newCooked) {
    const quote = this.scriptSource[node.start];
    this.edit(node.start + 1, node.end - 1, encodeString(newCooked, quote));
  }
  editQuasi(node, newCooked) {
    this.edit(node.start, node.end, encodeTemplate(newCooked));
  }
  slice(node) {
    return this.scriptSource.slice(node.start, node.end);
  }
  processClassExpr(node) {
    if (!node) return;
    switch (node.type) {
      case "StringLiteral": {
        const next = this.rewriteClassValue(node.value);
        if (next !== node.value) this.editStringLiteral(node, next);
        return;
      }
      case "TemplateLiteral":
        this.processTemplateClass(node);
        return;
      case "ConditionalExpression":
        this.processClassExpr(node.consequent);
        this.processClassExpr(node.alternate);
        return;
      case "LogicalExpression":
        // `cond && "cls"`: the left side is the condition, not a class.
        if (node.operator === "&&") this.processClassExpr(node.right);
        else {
          this.processClassExpr(node.left);
          this.processClassExpr(node.right);
        }
        return;
      case "BinaryExpression":
        if (node.operator === "+") {
          this.processClassExpr(node.left);
          this.processClassExpr(node.right);
        } else this.wrapDynamic(node);
        return;
      case "TSAsExpression":
      case "TSSatisfiesExpression":
        this.processClassExpr(node.expression);
        return;
      default:
        this.wrapDynamic(node);
    }
  }
  wrapDynamic(node) {
    this.usesClassHelper = true;
    this.edit(node.start, node.end, `__cssClass(${this.slice(node)})`);
  }
  processTemplateClass(node) {
    node.quasis.forEach((quasi, i) => {
      const cooked = quasi.value.cooked;
      const prev = node.quasis[i - 1]?.value.cooked;
      if (i > 0 && cooked && !/^\s/.test(cooked) && prev && !/\s$/.test(prev)) {
        this.warn(
          `class template splits a token across an interpolation: ${JSON.stringify(prev.slice(-16))} … ${JSON.stringify(cooked.slice(0, 16))}`,
        );
      }
      const next = this.rewriteClassValue(cooked);
      if (next !== cooked) this.editQuasi(quasi, next);
    });
    for (const expr of node.expressions) this.processClassExpr(expr);
  }
  noteSwapsForToken(token) {
    const gen = this.registry.genForToken(token);
    if (!this.swapTokens.has(gen))
      this.swapTokens.set(gen, this.registry.swapsForToken(token));
    return this.swapTokens.get(gen);
  }
  tracedTokensOf(node) {
    const values = this.tracer.traceStrings(node);
    if (!values) return null;
    const tokens = new Set();
    for (const value of values)
      for (const token of splitTokens(value))
        if (this.isUtil(token)) tokens.add(token);
    return tokens;
  }
  processClassList(ctx) {
    const { node, method } = ctx;
    const receiver = node.callee.object.object;
    const recv = `(${this.slice(receiver)})`;
    const args = node.arguments;
    const literalArg = (arg) =>
      isStringLit(arg) ? splitTokens(arg.value) : null;
    const mappedLiteral = (arg) =>
      literalArg(arg)
        .map((t) => (this.isUtil(t) ? this.registry.genForToken(t) : t))
        .join(" ");
    if (method === "add") {
      if (args.some((a) => a.type === "SpreadElement")) {
        const parts = args.map((arg) => {
          if (arg.type === "SpreadElement") {
            this.usesClassHelper = true;
            return `...(${this.slice(arg.argument)}).map((__v) => __cssClass(__v))`;
          }
          if (isStringLit(arg)) return JSON.stringify(mappedLiteral(arg));
          this.usesClassHelper = true;
          return `__cssClass(${this.slice(arg)})`;
        });
        this.edit(
          node.start,
          node.end,
          `${recv}.classList.add(${parts.join(", ")})`,
        );
      } else {
        for (const arg of args) {
          if (isStringLit(arg)) {
            const next = mappedLiteral(arg);
            if (next !== arg.value) this.editStringLiteral(arg, next);
          } else this.wrapDynamic(arg);
        }
      }
      return;
    }
    if (method === "remove" || method === "toggle" || method === "contains") {
      const [first] = args;
      const firstTokens =
        first && first.type !== "SpreadElement" ? literalArg(first) : null;
      let needsHelper = method === "contains";
      if (firstTokens) {
        if (
          firstTokens.some(
            (t) => this.isUtil(t) && this.noteSwapsForToken(t).length,
          )
        )
          needsHelper = true;
      } else if (first) {
        needsHelper = true;
        const traced =
          first.type === "SpreadElement"
            ? this.tracer.traceArrayStrings(first.argument)
            : this.tracer.traceStrings(first);
        if (traced) {
          for (const value of traced)
            for (const t of splitTokens(value))
              if (this.isUtil(t)) this.noteSwapsForToken(t);
        }
      }
      if (args.some((a) => a.type === "SpreadElement")) needsHelper = true;
      if (!needsHelper) {
        // Plain generated-class replacement keeps the original call shape.
        if (firstTokens) {
          const next = mappedLiteral(first);
          if (next !== first.value) this.editStringLiteral(first, next);
        } else if (first) this.wrapDynamic(first);
        if (method === "replace" && args[1]) {
          if (isStringLit(args[1])) {
            const next = mappedLiteral(args[1]);
            if (next !== args[1].value) this.editStringLiteral(args[1], next);
          } else this.wrapDynamic(args[1]);
        }
        return;
      }
      this.usesSwapHelpers = true;
      if (method === "remove") {
        const parts = [];
        for (const arg of args) {
          if (arg.type === "SpreadElement") {
            this.usesClassHelper = true;
            parts.push(
              `(${this.slice(arg.argument)}).forEach((__v) => __cossRemoveClass(${recv}, __cssClass(__v)))`,
            );
          } else if (isStringLit(arg)) {
            for (const t of literalArg(arg))
              parts.push(
                `__cossRemoveClass(${recv}, ${JSON.stringify(this.isUtil(t) ? this.registry.genForToken(t) : t)})`,
              );
          } else {
            this.usesClassHelper = true;
            parts.push(
              `__cossRemoveClass(${recv}, __cssClass(${this.slice(arg)}))`,
            );
          }
        }
        this.edit(node.start, node.end, parts.join(", "));
      } else if (method === "toggle") {
        const force = args[1] ? `, ${this.slice(args[1])}` : "";
        const tokenText = firstTokens
          ? JSON.stringify(this.registry.genForToken(firstTokens[0]))
          : ((this.usesClassHelper = true), `__cssClass(${this.slice(first)})`);
        this.edit(
          node.start,
          node.end,
          `__cossToggleClass(${recv}, ${tokenText}${force})`,
        );
      } else if (method === "contains") {
        const tokenText = firstTokens
          ? JSON.stringify(
              this.isUtil(firstTokens[0])
                ? this.registry.genForToken(firstTokens[0])
                : firstTokens[0],
            )
          : ((this.usesClassHelper = true), `__cssClass(${this.slice(first)})`);
        this.edit(
          node.start,
          node.end,
          `__cossContainsClass(${recv}, ${tokenText})`,
        );
      }
      return;
    }
    if (method === "replace") {
      for (const arg of args) {
        if (isStringLit(arg)) {
          const next = mappedLiteral(arg);
          if (next !== arg.value) this.editStringLiteral(arg, next);
        } else this.wrapDynamic(arg);
      }
    }
  }
  rewriteSelector(cooked) {
    let out = cooked;
    const matches = classSelectorsIn(cooked);
    for (let i = matches.length - 1; i >= 0; i--) {
      const [start, end, token] = matches[i];
      if (!this.isUtil(token)) continue;
      const gens = this.registry.listsContaining(token);
      if (!gens.length) {
        this.note(
          `selector class .${token} has no generated class list in this particle; left as is`,
        );
        continue;
      }
      const replacement =
        gens.length === 1
          ? `.${gens[0].name}`
          : `:is(${gens.map((g) => `.${g.name}`).join(",")})`;
      out = out.slice(0, start) + replacement + out.slice(end);
    }
    return out;
  }
  processSelector(ctx) {
    const arg = ctx.arg;
    if (isStringLit(arg)) {
      const next = this.rewriteSelector(arg.value);
      if (next !== arg.value) this.editStringLiteral(arg, next);
    } else if (arg.type === "TemplateLiteral") {
      arg.quasis.forEach((quasi, i) => {
        if (
          i < arg.quasis.length - 1 &&
          /(?<![\w-])\.[\w-]+$/.test(quasi.value.cooked)
        ) {
          this.warn(
            `selector template may split a class across an interpolation: ${JSON.stringify(quasi.value.cooked.slice(-24))}`,
          );
        }
        const next = this.rewriteSelector(quasi.value.cooked);
        if (next !== quasi.value.cooked) this.editQuasi(quasi, next);
      });
    }
  }
  processFreeString(node) {
    if (isStringLit(node)) {
      const next = node.value.replace(
        /(class\s*=\s*)("([^"]*)"|'([^']*)')/g,
        (m, prefix, quoted, dq, sq) => {
          const value = dq ?? sq;
          const quote = dq !== undefined ? '"' : "'";
          return `${prefix}${quote}${this.rewriteClassValue(value)}${quote}`;
        },
      );
      if (next !== node.value) this.editStringLiteral(node, next);
      return;
    }
    // Template literal: rewrite class attributes, including values split by
    // interpolations (each literal fragment becomes its own generated class).
    const segments = templateAttrSegments(node);
    if (!segments.length) return;
    const quasiEdits = new Map(); // quasi index -> span replacements on cooked
    const addQuasiEdit = (qi, start, end, text) => {
      const list = quasiEdits.get(qi) ?? [];
      list.push({ start, end, text });
      quasiEdits.set(qi, list);
    };
    for (const segment of segments) {
      if (segment.whole !== null) {
        const f = segment.fragments[0];
        addQuasiEdit(
          f.quasiIndex,
          f.start,
          f.end,
          this.rewriteClassValue(segment.whole),
        );
      } else {
        segment.fragments.forEach((f, i) => {
          const moreAfter = i < segment.fragments.length - 1;
          if (
            f.cooked &&
            !/\s$/.test(f.cooked) &&
            (moreAfter || i === segment.fragments.length - 1) &&
            i < segment.expressions.length
          ) {
            this.warn(
              `class attribute splits a token across an interpolation: ${JSON.stringify(f.cooked.slice(-20))}`,
            );
          }
          if (
            i > 0 &&
            f.cooked &&
            !/^\s/.test(f.cooked) &&
            segment.fragments[i - 1].cooked &&
            !/\s$/.test(segment.fragments[i - 1].cooked)
          ) {
            this.warn(
              `class attribute splits a token across an interpolation: ${JSON.stringify(f.cooked.slice(0, 20))}`,
            );
          }
          addQuasiEdit(
            f.quasiIndex,
            f.start,
            f.end,
            this.rewriteClassValue(f.cooked),
          );
        });
        for (const expr of segment.expressions) this.processClassExpr(expr);
      }
    }
    for (const [qi, replacements] of quasiEdits) {
      const quasi = node.quasis[qi];
      let cooked = quasi.value.cooked;
      replacements.sort((a, b) => b.start - a.start);
      for (const r of replacements)
        cooked = cooked.slice(0, r.start) + r.text + cooked.slice(r.end);
      if (cooked !== quasi.value.cooked) this.editQuasi(quasi, cooked);
    }
  }
  helperText() {
    const lines = [];
    if (this.usesClassHelper) {
      const map = new Map();
      for (const value of this.tracedValues) {
        const tokens = splitTokens(value);
        const utils = this.utilsOf(tokens);
        if (utils.length && utils.length === tokens.length)
          map.set(value, this.registry.genForList(utils));
        for (const token of utils)
          map.set(token, this.registry.genForToken(token));
      }
      lines.push(
        `const __cssMap: Record<string, string> = ${JSON.stringify(Object.fromEntries(map))};`,
      );
      lines.push(
        "const __cssClass = (value: unknown): string =>",
        '  __cssMap[String(value)] ?? String(value).split(" ").map((token) => __cssMap[token] ?? token).join(" ");',
      );
    }
    if (this.usesSwapHelpers) {
      const swaps = Object.fromEntries(
        [...this.swapTokens.entries()]
          .filter(([, v]) => v.length)
          .map(([k, v]) => [k, v]),
      );
      lines.push(
        `const __cossSwaps: Record<string, readonly (readonly [string, string])[]> = ${JSON.stringify(swaps)};`,
      );
      lines.push(
        "const __cossRemoveClass = (el: Element | null | undefined, token: string): void => {",
        "  if (!el) return;",
        "  el.classList.remove(token);",
        "  for (const [from, to] of __cossSwaps[token] ?? []) {",
        "    if (el.classList.contains(from)) {",
        "      el.classList.remove(from);",
        "      if (to) el.classList.add(to);",
        "    }",
        "  }",
        "};",
        "const __cossToggleClass = (el: Element | null | undefined, token: string, force?: boolean): boolean => {",
        "  if (!el) return false;",
        "  const has = el.classList.contains(token) || (__cossSwaps[token] ?? []).some(([from]) => el.classList.contains(from));",
        "  const on = force ?? !has;",
        "  if (on) el.classList.add(token);",
        "  else __cossRemoveClass(el, token);",
        "  return on;",
        "};",
        "const __cossContainsClass = (el: Element | null | undefined, token: string): boolean =>",
        "  !!el && (el.classList.contains(token) || (__cossSwaps[token] ?? []).some(([from]) => el.classList.contains(from)));",
      );
    }
    return lines.length ? `${lines.join("\n")}\n` : "";
  }
  applyEdits(source) {
    const sorted = [...this.edits].sort((a, b) => a.start - b.start);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].start < sorted[i - 1].end) {
        throw new Error(
          `${this.name}: overlapping generated edits at ${sorted[i - 1].start}..${sorted[i - 1].end} and ${sorted[i].start}..${sorted[i].end}`,
        );
      }
    }
    let out = source;
    for (let i = sorted.length - 1; i >= 0; i--) {
      const e = sorted[i];
      out = out.slice(0, e.start) + e.text + out.slice(e.end);
    }
    return out;
  }
  run() {
    // HTML first: its lists take the first numbers.
    const htmlEdits = [];
    for (const attr of scanHtmlClassAttrs(this.html)) {
      const utils = this.utilsOf(splitTokens(attr.value));
      if (utils.length) this.registry.genForList(utils);
    }
    for (const attr of scanHtmlClassAttrs(this.html)) {
      const next = this.rewriteClassValue(attr.value);
      if (next !== attr.value) htmlEdits.push({ ...attr, text: next });
    }
    let html = this.html;
    htmlEdits.sort((a, b) => b.valueStart - a.valueStart);
    for (const e of htmlEdits)
      html = html.slice(0, e.valueStart) + e.text + html.slice(e.valueEnd);

    let script = this.scriptSource ?? null;
    if (this.ast) {
      this.collectContexts();
      this.registerFromContexts();
      for (const ctx of this.contexts) {
        if (ctx.kind === "className" || ctx.kind === "setClass")
          this.processClassExpr(ctx.expr);
        else if (ctx.kind === "classList") this.processClassList(ctx);
        else if (ctx.kind === "selector") this.processSelector(ctx);
      }
      for (const node of this.freeStrings().sort((a, b) => a.start - b.start))
        this.processFreeString(node);
      const helpers = this.helperText();
      if (helpers) {
        let anchor = 0;
        walk(this.ast, (node) => {
          if (node.type === "ImportDeclaration")
            anchor = Math.max(anchor, node.end);
        });
        this.edit(anchor, anchor, `\n${helpers}`);
      }
      script = this.applyEdits(this.scriptSource);
    }
    return { html, script, registry: this.registry };
  }
}

function classAttrValues(cooked) {
  const values = [];
  const re = /class\s*=\s*("([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(cooked))) values.push(m[2] ?? m[3]);
  return values;
}

function scanHtmlClassAttrs(text) {
  const attrs = [];
  const re = /(?<=\s)class\s*=\s*("([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(text))) {
    const value = m[2] ?? m[3];
    const quoteIndex = m[0].indexOf(m[2] !== undefined ? '"' : "'");
    const valueStart = m.index + quoteIndex + 1;
    attrs.push({ valueStart, valueEnd: valueStart + value.length, value });
  }
  return attrs;
}

// Class attributes inside a template literal, as segments. A segment with
// `whole` set has a fully literal value; otherwise `fragments` holds the
// literal pieces (spans over their quasi's cooked text) and `expressions`
// the interpolations inside the value, in order.
function templateAttrSegments(node) {
  const segments = [];
  let open = null; // {quote, fragments, expressions, dynamic}
  const pushFragment = (quasiIndex, cooked, start, end) => {
    if (open)
      open.fragments.push({
        quasiIndex,
        start,
        end,
        cooked: cooked.slice(start, end),
      });
  };
  node.quasis.forEach((quasi, qi) => {
    const cooked = quasi.value.cooked;
    let i = 0;
    if (open) {
      open.curStart = 0;
      open.curQuasi = qi;
    }
    while (i < cooked.length) {
      if (!open) {
        const m = /class\s*=\s*(["'])/.exec(cooked.slice(i));
        if (!m) break;
        const valStart = i + m.index + m[0].length;
        open = {
          quote: m[1],
          fragments: [],
          expressions: [],
          curStart: valStart,
          curQuasi: qi,
        };
        i = valStart;
      } else {
        const close = cooked.indexOf(open.quote, i);
        if (close === -1) {
          pushFragment(qi, cooked, open.curStart, cooked.length);
          i = cooked.length;
        } else {
          pushFragment(qi, cooked, open.curStart, close);
          const whole = open.expressions.length
            ? null
            : open.fragments.map((f) => f.cooked).join("");
          segments.push({
            whole,
            fragments: open.fragments,
            expressions: open.expressions,
          });
          open = null;
          i = close + 1;
        }
      }
    }
    const expr = node.expressions[qi];
    if (expr && open) open.expressions.push(expr);
  });
  return segments;
}

const REFERENCE_CSS = `@reference "__REFERENCE__";\n@import "tailwindcss/utilities.css" layer(utilities) source(none);\n`;

async function makeCompiler(root, referencePath) {
  return compile(REFERENCE_CSS.replace("__REFERENCE__", referencePath), {
    base: root,
    onDependency: () => {},
  });
}

// Decides utility-ness with Tailwind itself: a token is a utility exactly
// when the compiler's build grows by building it alone. One shared compiler
// builds cumulatively, so the length delta per token is the test; this
// needs no list of utility names and marker classes such as `group` (which
// build nothing on their own) stay untouched.
async function classifyUtilities(root, referencePath, tokens) {
  const compiler = await makeCompiler(root, referencePath);
  const utilities = new Set();
  let prev = compiler.build([]).length;
  for (const token of tokens) {
    const len = compiler.build([token]).length;
    if (len > prev) utilities.add(token);
    prev = len;
  }
  return utilities;
}

async function compileParticleCss(root, referencePath, registry) {
  const rules = registry.order
    .map((entry) => `  .${entry.name} { @apply ${entry.utils.join(" ")}; }`)
    .join("\n");
  const input = `${REFERENCE_CSS.replace("__REFERENCE__", referencePath)}@layer utilities {\n${rules}\n}\n`;
  const compiler = await compile(input, { base: root, onDependency: () => {} });
  const built = compiler.build([]);
  const optimized = optimize(built, {}).code;
  const css = optimized
    .replace(/^\/\*! tailwindcss[^*]*\*\/\n/, BANNER)
    .replace(BANNER, `${BANNER}${LAYER_ORDER}`);
  if (!css.includes(LAYER_ORDER.trim()))
    throw new Error(
      "particles-css: generated stylesheet is missing its layer order",
    );
  return css;
}

function collectTokenUniverse(particlesData) {
  const tokens = new Set();
  const addValue = (value) => {
    for (const token of splitTokens(value)) tokens.add(token);
  };
  for (const { html, scriptSource, ast } of particlesData) {
    for (const attr of scanHtmlClassAttrs(html)) addValue(attr.value);
    if (!ast) continue;
    walk(ast, (node) => {
      if (isStringLit(node)) {
        addValue(node.value);
        // Tokens that only appear inside a markup string's class attribute
        // (sole utility there, or split by an interpolation) never show up
        // as clean whitespace-separated tokens of the whole string.
        for (const value of classAttrValues(node.value)) addValue(value);
      }
      if (node.type === "TemplateLiteral") {
        for (const quasi of node.quasis) addValue(quasi.value.cooked);
        for (const segment of templateAttrSegments(node)) {
          if (segment.whole !== null) addValue(segment.whole);
          else
            for (const fragment of segment.fragments) addValue(fragment.cooked);
        }
      }
      if (
        isCall(node) &&
        isMember(node.callee) &&
        [
          "querySelector",
          "querySelectorAll",
          "closest",
          "matches",
          "matchesAll",
        ].includes(node.callee.property?.name)
      ) {
        const arg = node.arguments[0];
        if (isStringLit(arg))
          for (const [, , token] of classSelectorsIn(arg.value))
            tokens.add(token);
      }
    });
  }
  return tokens;
}

// Generates every particle's CSS version into
// <outDir>/particles-css/<name>.{html,css,ts} and returns the set of names
// that have one. Particles whose html and script use no utilities get none.
export async function generateParticleCssVersions({ root, outDir, particles }) {
  const referencePath = join(root, "src/styles/reference.css");
  const data = [];
  for (const particle of particles) {
    const htmlPath = join(root, "particles", `${particle.name}.html`);
    const scriptPath = join(root, "particles", `${particle.name}.ts`);
    let html;
    try {
      html = readFileSync(htmlPath, "utf8");
    } catch {
      continue;
    }
    let scriptSource = null;
    try {
      scriptSource = readFileSync(scriptPath, "utf8");
    } catch {
      scriptSource = null;
    }
    data.push({
      name: particle.name,
      html,
      scriptSource,
      ast: scriptSource ? parseTs(scriptSource) : null,
    });
  }

  const utilities = await classifyUtilities(
    root,
    referencePath,
    collectTokenUniverse(data),
  );
  const warnings = [];
  const versions = new Map();
  const cssOutDir = join(outDir, "particles-css");
  mkdirSync(cssOutDir, { recursive: true });

  for (const entry of data) {
    const processor = new ParticleProcessor({
      name: entry.name,
      html: entry.html,
      scriptSource: entry.scriptSource,
      utilities,
      warnings,
    });
    const { html, script, registry } = processor.run();
    for (const note of processor.notes)
      console.warn(`particles-css note: ${note}`);
    if (!registry.order.length) continue;
    for (const gen of registry.order) {
      for (const token of gen.utils) {
        if (/[;{}]/.test(token))
          warnings.push(
            `${entry.name}: token cannot be used in @apply: ${token}`,
          );
      }
    }
    const css = await compileParticleCss(root, referencePath, registry);
    writeFileSync(
      join(cssOutDir, `${entry.name}.html`),
      `${formatHtml(html)}\n`,
    );
    writeFileSync(join(cssOutDir, `${entry.name}.css`), css);
    if (entry.scriptSource !== null)
      writeFileSync(
        join(cssOutDir, `${entry.name}.ts`),
        formatTemplates(script),
      );
    versions.set(entry.name, { hasScript: entry.scriptSource !== null });
  }

  for (const warning of warnings) console.warn(`particles-css: ${warning}`);
  if (warnings.length) {
    throw new Error(
      `particles-css: ${warnings.length} particle(s) could not be rewritten mechanically (see warnings above)`,
    );
  }
  return versions;
}
