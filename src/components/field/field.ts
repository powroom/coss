import "@ui-sdk/web/field";
import { validityChanged } from "@ui-sdk/core/renderer";
import "./theme.css";
import "./field.css";
import { watchRoots } from "./define-slot";

type ValidationMode = "onSubmit" | "onBlur" | "onChange";

// UI SDK shows a field's error only after a submit attempt. Base UI also
// offers validation on blur and on every change; `validation-mode` selects
// the moment, on the field or on the form around it (on the field wins).
// The default stays onSubmit, which is UI SDK's own behaviour.
function controlsOf(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>("*")).filter(
    (el) =>
      (el instanceof HTMLInputElement ||
        el instanceof HTMLSelectElement ||
        el instanceof HTMLTextAreaElement ||
        "validity" in el) &&
      (el as HTMLInputElement).type !== "hidden",
  );
}

function isValid(root: HTMLElement): boolean | null {
  const controls = controlsOf(root);
  if (controls.length === 0) return null;
  for (const control of controls) {
    const input = control as HTMLInputElement;
    if (
      input.validity &&
      input.willValidate !== false &&
      !input.validity.valid
    ) {
      return false;
    }
  }
  return true;
}

watchRoots("ui-field", (el) => {
  const field = el as HTMLElement & { invalid?: boolean | undefined };
  Object.defineProperty(el, "validationMode", {
    configurable: true,
    enumerable: true,
    get: () => el.getAttribute("validation-mode") ?? undefined,
    set: (value: string | undefined) => {
      if (value === undefined) el.removeAttribute("validation-mode");
      else el.setAttribute("validation-mode", value);
    },
  });
  let revealed = false;

  const mode = (): ValidationMode => {
    const own = el.getAttribute("validation-mode");
    const form = el.closest("form")?.getAttribute("validation-mode");
    const value = own ?? form ?? "onSubmit";
    return value === "onBlur" || value === "onChange" ? value : "onSubmit";
  };
  const sync = (): void => {
    const valid = isValid(el);
    field.invalid = valid === null ? undefined : !valid;
    revealed = valid === false;
  };

  el.addEventListener("focusout", (event) => {
    if (mode() !== "onBlur") return;
    const related = (event as FocusEvent).relatedTarget;
    if (related instanceof Node && el.contains(related)) return;
    sync();
  });
  const onChange = (): void => {
    if (mode() === "onChange" || (mode() === "onBlur" && revealed)) sync();
  };
  el.addEventListener("input", onChange);
  el.addEventListener("change", onChange);

  // UI SDK checks a field again when `input` or `change` reaches the document. From a shadow root
  // the first arrives as the host's event and the second never leaves.
  const root = el.getRootNode();
  if (root instanceof ShadowRoot) {
    const check = (event: Event): void =>
      validityChanged(event.target as HTMLElement);
    el.addEventListener("input", check);
    el.addEventListener("change", check);
  }

  root.addEventListener(
    "reset",
    (event) => {
      const form = el.closest("form");
      if (form && event.target === form) {
        revealed = false;
        field.invalid = undefined;
      }
    },
    true,
  );
});
