import { z } from "zod";

const schema = z.object({
  age: z.coerce
    .number({ message: "Please enter a number." })
    .positive({ message: "Number must be positive." }),
  name: z.string().min(1, { message: "Please enter a name." }),
});

type Errors = Record<string, string[] | undefined>;

function findErrors(data: FormData): Errors {
  const result = schema.safeParse(Object.fromEntries(data));
  return result.success ? {} : z.flattenError(result.error).fieldErrors;
}

export function mount(root: HTMLElement) {
  const form = root.querySelector("form");
  const button = root.querySelector("ui-button");
  if (!form || !button) return;
  const fields = [...root.querySelectorAll("ui-field")].map((element) => ({
    element,
    error: element.querySelector("ui-field-error"),
    input: element.querySelector("input"),
    name: element.getAttribute("name") ?? "",
  }));

  const setError = (field: (typeof fields)[number], message?: string) => {
    field.element.invalid = message ? true : undefined;
    if (field.error) field.error.textContent = message ?? "";
  };

  const focusInvalid = () => {
    const invalid = fields.find((field) => field.element.invalid);
    invalid?.input?.focus();
    invalid?.input?.select();
    return invalid !== undefined;
  };

  for (const field of fields) {
    // Editing a field clears its error until the next submit.
    field.input?.addEventListener("input", () => setError(field));
  }

  form.addEventListener("submit", (event) => event.preventDefault());
  button.addEventListener("action", (event) => {
    if (focusInvalid()) return;
    const data = new FormData(form);
    const errors = findErrors(data);
    const wait = new Promise((resolve) => window.setTimeout(resolve, 800));
    event.detail.waitUntil(wait);
    wait.then(() => {
      for (const field of fields) setError(field, errors[field.name]?.[0]);
      if (focusInvalid()) return;
      window.alert(
        `Name: ${data.get("name") || ""}\nAge: ${data.get("age") || ""}`,
      );
    });
  });
}
