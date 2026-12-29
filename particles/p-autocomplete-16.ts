import { createAsyncOptions } from "@ui-sdk/core/async-options";

// Set a Google Maps key with the Places API (New) enabled to fetch live
// suggestions. Without a key, the demo falls back to sample addresses.
const GOOGLE_MAPS_API_KEY: string = "";

type AddressSuggestion = {
  text: string;
  mainText: string;
  secondaryText: string;
};

const sampleAddresses: AddressSuggestion[] = [
  {
    mainText: "1600 Amphitheatre Parkway",
    secondaryText: "Mountain View, CA 94043, USA",
  },
  {
    mainText: "1600 Pennsylvania Avenue NW",
    secondaryText: "Washington, DC 20500, USA",
  },
  { mainText: "350 Fifth Avenue", secondaryText: "New York, NY 10118, USA" },
  {
    mainText: "221B Baker Street",
    secondaryText: "London NW1 6XE, United Kingdom",
  },
  {
    mainText: "Champ de Mars, 5 Avenue Anatole France",
    secondaryText: "75007 Paris, France",
  },
  { mainText: "Piazza del Colosseo, 1", secondaryText: "00184 Roma RM, Italy" },
  { mainText: "Platz der Republik 1", secondaryText: "11011 Berlin, Germany" },
  {
    mainText: "1 Macquarie Street",
    secondaryText: "Sydney NSW 2000, Australia",
  },
].map((address) => ({
  ...address,
  text: `${address.mainText}, ${address.secondaryText}`,
}));

type PlacesAutocompleteResponse = {
  suggestions?: {
    placePrediction?: {
      text?: { text?: string };
      structuredFormat?: {
        mainText?: { text?: string };
        secondaryText?: { text?: string };
      };
    };
  }[];
};

async function fetchAddressSuggestions(
  query: string,
  sessionToken: string,
  signal: AbortSignal,
): Promise<AddressSuggestion[]> {
  const response = await fetch(
    "https://places.googleapis.com/v1/places:autocomplete",
    {
      body: JSON.stringify({ input: query, sessionToken }),
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": GOOGLE_MAPS_API_KEY,
      },
      method: "POST",
      signal,
    },
  );
  if (!response.ok) {
    throw new Error("Places API request failed");
  }
  const data = (await response.json()) as PlacesAutocompleteResponse;
  return (data.suggestions ?? []).flatMap(({ placePrediction }) => {
    const text = placePrediction?.text?.text;
    if (!text) return [];
    return {
      mainText: placePrediction.structuredFormat?.mainText?.text ?? text,
      secondaryText:
        placePrediction.structuredFormat?.secondaryText?.text ?? "",
      text,
    };
  });
}

async function searchSampleAddresses(
  query: string,
): Promise<AddressSuggestion[]> {
  await new Promise((resolve) =>
    setTimeout(resolve, Math.random() * 500 + 100),
  );
  const lowerQuery = query.toLowerCase();
  return sampleAddresses.filter((address) =>
    address.text.toLowerCase().includes(lowerQuery),
  );
}

export function mount(root: HTMLElement) {
  const autocomplete = root.querySelector("ui-autocomplete");
  const content = root.querySelector("ui-autocomplete-content");
  const list = root.querySelector("ui-autocomplete-list");
  const status = root.querySelector("ui-autocomplete-status");
  const template = root.querySelector("template");
  if (!autocomplete || !content || !list || !status || !template) return;

  // A short-lived session token groups Autocomplete + Place Details requests
  // for billing.
  let sessionToken: string | null = null;

  // Waits for typing to pause and leaves out the results of older searches.
  const addresses = createAsyncOptions(
    (text, { signal }) => {
      const query = text.trim();
      if (!GOOGLE_MAPS_API_KEY) return searchSampleAddresses(query);
      sessionToken ??= crypto.randomUUID();
      return fetchAddressSuggestions(query, sessionToken, signal);
    },
    { debounce: 300, minLength: 1 },
  );

  const createItem = ({ text, mainText, secondaryText }: AddressSuggestion) => {
    const item = template.content.firstElementChild!.cloneNode(
      true,
    ) as HTMLElement;
    item.setAttribute("value", text);
    item.setAttribute("label", text);
    item.querySelector("[data-main]")!.textContent = mainText;
    item.querySelector("[data-secondary]")!.textContent = secondaryText;
    return item;
  };

  const showMessage = (className: string, text: string) => {
    const message = document.createElement("span");
    message.className = className;
    message.textContent = text;
    status.replaceChildren(message);
    return message;
  };

  const show = () => {
    const { items, query, status: state } = addresses.getState();
    const suggestions = state === "error" ? [] : items;
    list.replaceChildren(...suggestions.map(createItem));
    if (state === "loading") content.setAttribute("aria-busy", "true");
    else content.removeAttribute("aria-busy");
    if (state === "loading") {
      const message = showMessage(
        "flex items-center justify-between gap-2 text-muted-foreground",
        "Searching addresses...",
      );
      const spinner = document.createElement("coss-spinner");
      spinner.className = "size-4.5 sm:size-4";
      message.append(spinner);
    } else if (state === "error") {
      showMessage(
        "font-normal text-destructive text-sm",
        "Could not load address suggestions. Please try again.",
      );
    } else if (suggestions.length === 0 && query) {
      showMessage(
        "font-normal text-muted-foreground text-sm",
        `No addresses found for "${query}"`,
      );
    } else {
      status.textContent = `${suggestions.length} suggestion${suggestions.length === 1 ? "" : "s"} found`;
    }
  };

  const unsubscribe = addresses.subscribe(show);
  autocomplete.addEventListener("valuechange", (event) => {
    const { value, reason } = (
      event as CustomEvent<{ value: string; reason: string }>
    ).detail;
    addresses.setQuery(value);
    // Selecting a suggestion ends the billing session. In a real app, fetch the
    // place details with the same token before resetting it.
    if (reason === "item-press") sessionToken = null;
  });
  return () => {
    unsubscribe();
    addresses.cancel();
  };
}
