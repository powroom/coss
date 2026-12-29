import "./theme.css";
import "./spinner.css";
import { BaseElement, defineElement } from "./define-slot";

const loader =
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>';

defineElement(
  "coss-spinner",
  class extends BaseElement {
    connectedCallback(): void {
      this.setAttribute("data-slot", "spinner");
      if (!this.hasAttribute("role")) this.setAttribute("role", "status");
      if (!this.hasAttribute("aria-label"))
        this.setAttribute("aria-label", "Loading");
      if (!this.querySelector("svg")) this.innerHTML = loader;
    }
  },
);
