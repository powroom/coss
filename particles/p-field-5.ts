const keys = [
  "badInput",
  "customError",
  "patternMismatch",
  "rangeOverflow",
  "rangeUnderflow",
  "stepMismatch",
  "tooLong",
  "tooShort",
  "typeMismatch",
  "valid",
  "valueMissing",
] as const;

type State = Record<(typeof keys)[number], boolean | null>;

// No error yet: `valid` is null until the first check.
const clean = (valid: boolean | null) =>
  Object.fromEntries(
    keys.map((key) => [key, key === "valid" ? valid : false]),
  ) as State;

export function mount(root: HTMLElement) {
  const field = root.querySelector("ui-field");
  const input = root.querySelector("input");
  const message = root.querySelector<HTMLElement>("[data-error]");
  const output = root.querySelector("[data-validity]");
  if (!field || !input || !message || !output) return;

  let edited = false;
  let invalid = false;

  const print = (validity: object) => {
    output.textContent = JSON.stringify(validity, null, 2);
  };

  const show = (state: State) => {
    invalid = state.valid === false;
    const error = invalid ? input.validationMessage : "";
    field.invalid = invalid || undefined;
    message.hidden = !error;
    message.textContent = error;
    print({
      value: input.value,
      state,
      error,
      errors: error ? [error] : [],
      initialValue: input.defaultValue,
      validity: state,
    });
  };

  const check = () => {
    const { validity } = input;
    // An empty field counts as missing only after an edit.
    if (validity.valueMissing && !edited) {
      show(clean(true));
      return;
    }
    show(Object.fromEntries(keys.map((key) => [key, validity[key]])) as State);
  };

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") check();
  });
  input.addEventListener("input", () => {
    edited = true;
    if (!invalid) return;
    // An edit clears the error until the next check, unless the value is gone.
    if (input.validity.valueMissing) check();
    else show(clean(true));
  });

  print({
    state: clean(null),
    error: "",
    errors: [],
    value: null,
    initialValue: input.defaultValue,
    validity: clean(null),
  });
}
