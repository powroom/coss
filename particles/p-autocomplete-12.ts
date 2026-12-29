import { createAsyncOptions } from "@ui-sdk/core/async-options";
import { matchRanges } from "@ui-sdk/core/text-match";

type Movie = { id: string; title: string; year: number };

const top100Movies: Movie[] = [
  { id: "1", title: "The Shawshank Redemption", year: 1994 },
  { id: "2", title: "The Godfather", year: 1972 },
  { id: "3", title: "The Dark Knight", year: 2008 },
  { id: "4", title: "The Godfather Part II", year: 1974 },
  { id: "5", title: "12 Angry Men", year: 1957 },
  { id: "8", title: "Pulp Fiction", year: 1994 },
  { id: "11", title: "Forrest Gump", year: 1994 },
  { id: "14", title: "Inception", year: 2010 },
];

const contains = (text: string, query: string) =>
  matchRanges(text, query, "contains").length > 0;

async function searchMovies(query: string): Promise<Movie[]> {
  await new Promise((resolve) =>
    setTimeout(resolve, Math.random() * 500 + 100),
  );
  if (Math.random() < 0.01 || query === "will_error") {
    throw new Error("Network error");
  }
  return top100Movies.filter(
    (movie) =>
      contains(movie.title, query) || contains(String(movie.year), query),
  );
}

export function mount(root: HTMLElement) {
  const autocomplete = root.querySelector("ui-autocomplete");
  const content = root.querySelector("ui-autocomplete-content");
  const list = root.querySelector("ui-autocomplete-list");
  const status = root.querySelector("ui-autocomplete-status");
  const template = root.querySelector("template");
  if (!autocomplete || !content || !list || !status || !template) return;

  // Waits for typing to pause and leaves out the results of older searches.
  const movies = createAsyncOptions(searchMovies, {
    debounce: 300,
    minLength: 1,
  });

  const createItem = ({ title, year }: Movie) => {
    const item = template.content.firstElementChild!.cloneNode(
      true,
    ) as HTMLElement;
    item.setAttribute("value", title);
    item.setAttribute("label", title);
    item.querySelector("[data-title]")!.textContent = title;
    item.querySelector("[data-year]")!.textContent = String(year);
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
    const { items, query, status: state } = movies.getState();
    const results = state === "error" ? [] : items;
    list.replaceChildren(...results.map(createItem));
    if (state === "loading") content.setAttribute("aria-busy", "true");
    else content.removeAttribute("aria-busy");
    if (state === "loading") {
      const message = showMessage(
        "flex items-center justify-between gap-2 text-muted-foreground",
        "Searching...",
      );
      const spinner = document.createElement("coss-spinner");
      spinner.className = "size-4.5 sm:size-4";
      message.append(spinner);
    } else if (state === "error") {
      showMessage(
        "font-normal text-destructive text-sm",
        "Failed to fetch movies. Please try again.",
      );
    } else if (results.length === 0 && query) {
      showMessage(
        "font-normal text-muted-foreground text-sm",
        `Movie or year "${query}" does not exist in the Top 100 IMDb movies`,
      );
    } else {
      status.textContent = `${results.length} result${results.length === 1 ? "" : "s"} found`;
    }
  };

  const unsubscribe = movies.subscribe(show);
  autocomplete.addEventListener("valuechange", (event) => {
    movies.setQuery((event as CustomEvent<{ value: string }>).detail.value);
  });
  return () => {
    unsubscribe();
    movies.cancel();
  };
}
