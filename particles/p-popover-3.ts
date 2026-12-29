export function mount(root: HTMLElement) {
  const popover = root.querySelector("ui-popover");
  const content = root.querySelector("ui-popover-content");
  if (!popover || !content) return;
  const show = (payload: string | undefined) => {
    for (const section of content.querySelectorAll<HTMLElement>(
      "[data-payload]",
    )) {
      section.hidden = section.dataset.payload !== payload;
    }
    content.setAttribute(
      "aria-label",
      payload === "profile" ? "Profile" : "Notifications",
    );
  };
  popover.addEventListener("payloadchange", (event) => {
    const detail = (event as CustomEvent<{ value: string | undefined }>).detail;
    show(detail.value);
  });
}
