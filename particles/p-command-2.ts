import { matchRanges } from "@ui-sdk/core/text-match";

const GROUPS: Array<{
  items: Array<{ keywords?: string[]; label: string; value: string }>;
}> = [
  {
    items: [
      { keywords: ["dash"], label: "Dashboard", value: "dashboard" },
      { keywords: ["proj"], label: "Projects", value: "projects" },
      { keywords: ["team"], label: "Team", value: "team" },
    ],
  },
  {
    items: [
      { keywords: ["prof"], label: "Profile", value: "profile" },
      { keywords: ["acc"], label: "Account", value: "account" },
      { keywords: ["pref"], label: "Preferences", value: "preferences" },
    ],
  },
  {
    items: [
      { keywords: ["docs"], label: "Documentation", value: "documentation" },
      { keywords: ["sup"], label: "Support", value: "support" },
      { keywords: ["feed"], label: "Feedback", value: "feedback" },
    ],
  },
];

const contains = (text: string, query: string): boolean =>
  matchRanges(text, query, "contains").length > 0;

export function mount(root: HTMLElement) {
  const dialog = root.querySelector<HTMLElement & { open: boolean }>(
    "ui-dialog",
  );
  const searchCommand = root.querySelector<HTMLElementTagNameMap["ui-command"]>(
    '[data-mode="search"]',
  );
  const aiCommand = root.querySelector<HTMLElement>('[data-mode="ai"]');
  const searchInput = root.querySelector<HTMLInputElement>(
    '[data-mode="search"] input',
  );
  const aiInput = root.querySelector<HTMLInputElement>(
    '[data-mode="ai"] input',
  );
  if (!dialog || !searchCommand || !aiCommand || !searchInput || !aiInput)
    return;

  const show = (el: Element, on: boolean) => el.classList.toggle("hidden", !on);
  const byAttr = (name: string, value: string) =>
    root.querySelectorAll(`[data-${name}="${value}"]`);

  let mode: "search" | "ai" = "search";
  let generating = false;
  let abortController: AbortController | null = null;

  const hasResults = (query: string) =>
    !query.trim() ||
    GROUPS.some((group) =>
      group.items.some(
        (item) =>
          contains(item.label, query) ||
          contains(item.value, query) ||
          (item.keywords?.some((keyword) => contains(keyword, query)) ?? false),
      ),
    );

  const updateSearchFooter = (query: string) => {
    const results = hasResults(query);
    for (const el of byAttr("search-footer", "results")) show(el, results);
    for (const el of byAttr("search-footer", "empty")) show(el, !results);
    // The empty message is in the page only while nothing matches, once the change is applied.
    queueMicrotask(() => {
      const emptyQuery = root.querySelector("[data-empty-query]");
      if (emptyQuery) emptyQuery.textContent = query;
    });
  };

  const setAISection = (
    section: "empty" | "loading" | "response" | "error",
  ) => {
    show(root.querySelector("[data-ai-empty]")!, section === "empty");
    show(root.querySelector("[data-ai-loading]")!, section === "loading");
    show(root.querySelector("[data-ai-response]")!, section === "response");
    show(root.querySelector("[data-ai-error]")!, section === "error");
    for (const el of byAttr("ai-footer", "generating"))
      show(el, section === "loading");
    for (const el of byAttr("ai-footer", "response"))
      show(el, section === "response");
    for (const el of byAttr("ai-footer", "idle")) {
      show(el, section === "empty" || section === "error");
    }
  };

  const clearGeneration = () => {
    abortController?.abort();
    abortController = null;
    generating = false;
    aiInput.disabled = false;
  };

  const generate = async (query: string) => {
    if (!query.trim()) return;
    clearGeneration();
    const controller = new AbortController();
    abortController = controller;
    generating = true;
    aiInput.disabled = true;
    aiInput.value = "";
    const submitted = root.querySelector("[data-submitted-query]");
    if (submitted) submitted.textContent = `"${query}"`;
    setAISection("loading");

    let section: "response" | "error" = "response";
    try {
      // Stands in for the request to the model.
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(resolve, 1500);
        controller.signal.addEventListener("abort", () => {
          clearTimeout(timeout);
          reject(new Error("aborted"));
        });
      });
    } catch {
      section = "error";
    }
    if (controller.signal.aborted) return;
    clearGeneration();
    setAISection(section);
    aiInput.focus();
  };

  const showMode = (next: "search" | "ai") => {
    mode = next;
    show(searchCommand, next === "search");
    show(aiCommand, next === "ai");
  };

  const resetAI = () => {
    clearGeneration();
    aiInput.value = "";
    setAISection("empty");
  };

  const backToSearch = () => {
    resetAI();
    searchCommand.query = "";
    updateSearchFooter("");
    showMode("search");
    searchInput.focus();
  };

  const askAI = (queryOverride?: string) => {
    const query = (queryOverride ?? searchInput.value).trim();
    showMode("ai");
    if (query) {
      generate(query);
    } else {
      resetAI();
      aiInput.focus();
    }
  };

  searchCommand.addEventListener("querychange", (event) =>
    updateSearchFooter(event.detail.value),
  );
  searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Tab") {
      event.preventDefault();
      askAI();
    }
    if (
      event.key === "Enter" &&
      !hasResults(searchInput.value) &&
      searchInput.value.trim()
    ) {
      event.preventDefault();
      askAI();
    }
  });
  root.querySelector("[data-ask-ai]")?.addEventListener("click", () => askAI());
  searchCommand.addEventListener("action", () => {
    dialog.open = false;
  });

  aiInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !generating) {
      event.preventDefault();
      generate(aiInput.value);
    }
    if (event.key === "Escape") {
      event.preventDefault();
      backToSearch();
    }
  });
  root
    .querySelector("[data-back-search]")
    ?.addEventListener("click", backToSearch);

  dialog.addEventListener(
    "keydown",
    (event) => {
      if (mode === "ai" && event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        backToSearch();
      }
    },
    true,
  );
  dialog.addEventListener("openchange", (event) => {
    const detail = (event as CustomEvent<{ value: boolean }>).detail;
    if (!detail.value) {
      resetAI();
      searchCommand.query = "";
      updateSearchFooter("");
      showMode("search");
    }
  });

  return clearGeneration;
}
