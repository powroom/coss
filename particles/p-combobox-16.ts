export function mount(root: HTMLElement) {
  const combobox = root.querySelector<HTMLElement & { value: string | null }>(
    "ui-combobox",
  );
  const list = root.querySelector("ui-combobox-list");
  if (!combobox || !list) return;

  const timezones = Intl.supportedValuesOf("timeZone").map((timezone) => {
    const formatter = new Intl.DateTimeFormat("en", {
      timeZone: timezone,
      timeZoneName: "shortOffset",
    });
    const parts = formatter.formatToParts(new Date());
    const offset =
      parts.find((part) => part.type === "timeZoneName")?.value || "";
    const modifiedOffset = offset === "GMT" ? "GMT+0" : offset;
    const offsetMatch = offset.match(/GMT([+-]?)(\d+)(?::(\d+))?/);
    const sign = offsetMatch?.[1] === "-" ? -1 : 1;
    const hours = Number.parseInt(offsetMatch?.[2] || "0", 10);
    const minutes = Number.parseInt(offsetMatch?.[3] || "0", 10);
    return {
      label: `(${modifiedOffset}) ${timezone.replace(/_/g, " ")}`,
      numericOffset: sign * (hours * 60 + minutes),
      value: timezone,
    };
  });
  timezones.sort((a, b) => a.numericOffset - b.numericOffset);
  list.innerHTML = timezones
    .map(
      (item) =>
        `<ui-combobox-item value="${item.value}" label="${item.label}">
          <ui-combobox-item-indicator></ui-combobox-item-indicator>
          <ui-combobox-item-text>${item.label}</ui-combobox-item-text>
        </ui-combobox-item>`,
    )
    .join("");

  combobox.value = "Europe/London";
}
