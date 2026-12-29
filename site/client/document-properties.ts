// @property rules only register from document-level stylesheets, not from a
// shadow root, so the Tailwind properties the coss-wc CSS relies on (such as
// --tw-border-style) are adopted by the document once per property name.
const registered = new Set<string>();

export function registerDocumentProperties(sheet: CSSStyleSheet): void {
  const rules = [...sheet.cssRules].filter(
    (rule): rule is CSSPropertyRule =>
      "name" in rule &&
      typeof rule.name === "string" &&
      "syntax" in rule &&
      "inherits" in rule &&
      !registered.has(rule.name),
  );
  if (!rules.length) return;
  for (const rule of rules) registered.add(rule.name);
  const properties = new CSSStyleSheet();
  properties.replaceSync(rules.map((rule) => rule.cssText).join("\n"));
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, properties];
}
