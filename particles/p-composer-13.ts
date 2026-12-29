import { matchRanges } from "@ui-sdk/core/text-match";

type Draft = HTMLElementTagNameMap["coss-composer"]["value"];
type Item = {
  id: string;
  kind: "member" | "contact" | "tag";
  label: string;
  description: string;
};
type Tag = { id: string; label: string; color: string; people: string[] };

const slug = (name: string): string => name.toLowerCase().replaceAll(" ", "-");

const memberData = [
  ["Alex Morgan", "Design", "1543610892-0b1f7e6d8ac1"],
  ["Sam Rivera", "Engineering", "1507003211169-0a1dd7228f2d"],
  ["Taylor Kim", "Product", "1472099645785-5658abf4ff4e"],
  ["Jordan Lee", "Marketing", "1500648767791-00dcc994a43e"],
  ["Casey Chen", "Support", "1494790108377-be9c29b29330"],
  ["Morgan Davis", "Operations", "1655874819398-c6dfbec68ac7"],
  ["Jamie Wilson", "Finance", "1438761681033-6461ffad8d80"],
  ["Riley Patel", "Research", "1628157588553-5eeea00af15c"],
];

const members: Item[] = memberData.map(([label, description]) => ({
  id: `member:${slug(label)}`,
  kind: "member",
  label,
  description,
}));

const photos = new Map(
  memberData.map(([label, , photo]) => [
    `member:${slug(label)}`,
    `https://images.unsplash.com/photo-${photo}?w=96&h=96&dpr=2&q=80`,
  ]),
);

const tags: Tag[] = [
  {
    color: "bg-sky-500",
    id: "tag:clients",
    label: "Clients",
    people: [
      "Ben Carter",
      "Chloe Martin",
      "Sarah Lim",
      "Tom Okafor",
      "Ava Novak",
    ],
  },
  {
    color: "bg-amber-500",
    id: "tag:newsletter",
    label: "Newsletter",
    people: [
      "Aiden Brooks",
      "Bella Ortiz",
      "Caleb Foster",
      "Daisy Nguyen",
      "Elijah Grant",
      "Fiona Walsh",
      "Gabriel Silva",
      "Hannah Reed",
      "Isaac Moreno",
      "Julia Hart",
      "Kai Thompson",
      "Lena Fischer",
      "Mason Clarke",
      "Nora Bennett",
      "Oscar Diaz",
      "Priya Shah",
      "Quinn Murphy",
      "Rosa Alvarez",
      "Sarah Lim",
      "Tara Quinn",
      "Umar Haddad",
      "Vera Lindqvist",
      "Wes Turner",
      "Xena Park",
      "Yusuf Demir",
    ],
  },
];

const tagsOf = (name: string): Tag[] =>
  tags.filter((tag) => tag.people.includes(name));

const contacts: Item[] = [...new Set(tags.flatMap((tag) => tag.people))]
  .sort((a, b) => a.localeCompare(b))
  .map((label) => ({
    id: `contact:${slug(label)}`,
    kind: "contact",
    label,
    description: `${slug(label).replace("-", ".")}@example.com`,
  }));

const tagItems: Item[] = tags.map((tag) => ({
  id: tag.id,
  kind: "tag",
  label: tag.label,
  description: `${tag.people.length} people`,
}));

const items = [...members, ...contacts, ...tagItems];
const groupLabels = {
  member: "Team members",
  contact: "Contacts",
  tag: "Tags",
};

const contains = (text: string, query: string): boolean =>
  !query || matchRanges(text, query, "contains").length > 0;
const startsWith = (text: string, query: string): boolean =>
  !query || matchRanges(text, query, "startsWith").length > 0;

// Members, contacts and tags that match. Tags come first once one starts with what is typed.
function search(query: string) {
  const matches = items.filter(
    (item) =>
      contains(item.label, query) ||
      (item.kind === "member" && contains(item.description, query)) ||
      (item.kind === "contact" &&
        tagsOf(item.label).some((tag) => contains(tag.label, query))),
  );
  const startsTag = (item: Item): boolean =>
    item.kind === "tag" && startsWith(item.label, query);
  const kinds =
    query.length >= 2 && matches.some(startsTag)
      ? (["tag", "member", "contact"] as const)
      : (["member", "contact", "tag"] as const);
  return kinds.map((kind) => ({
    type: "group" as const,
    label: groupLabels[kind],
    items: matches
      .filter((item) => item.kind === kind)
      .sort((a, b) => Number(startsTag(b)) - Number(startsTag(a))),
  }));
}

// Puts `insert` in place of the text from `start` to `end`.
function replaceText(
  draft: Draft,
  start: number,
  end: number,
  insert: Draft = [],
): Draft {
  let offset = 0;
  return draft.flatMap((part): Draft => {
    const from = offset;
    offset +=
      part.type === "text"
        ? part.text.length
        : part.trigger.length + part.label.length;
    if (part.type !== "text" || start < from || start >= offset) return [part];
    return [
      { type: "text", text: part.text.slice(0, start - from) },
      ...insert,
      { type: "text", text: part.text.slice(end - from) },
    ];
  });
}

const dot = (source: Tag, className: string): string =>
  `<span class="shrink-0 rounded-full ${source.color} ${className}"></span>`;

function itemMedia(item: { id: string; label: string }): string {
  const tag = tags.find((entry) => entry.id === item.id);
  if (tag) {
    return `<span aria-hidden="true" class="flex size-5 shrink-0 items-center justify-center">${dot(tag, "size-2")}</span>`;
  }
  const photo = photos.get(item.id);
  const initials = item.label.split(" ").map((word) => word.charAt(0));
  return `<ui-avatar
    aria-hidden="true"
    class="mt-0.5 self-start [--avatar-size:--spacing(5)] sm:mt-0"
  >
    ${photo ? `<img alt="" src="${photo}">` : ""}
    <ui-avatar-fallback>${initials.join("")}</ui-avatar-fallback>
  </ui-avatar>`;
}

function badgeList(list: Tag[]): string {
  const badges = list.map(
    (tag) => `<coss-badge data-variant="outline">
      ${dot(tag, "size-1.5")}
      ${tag.label}
    </coss-badge>`,
  );
  return `<span class="flex flex-wrap items-center justify-end gap-1">${badges.join("")}</span>`;
}

export function mount(root: HTMLElement) {
  const composer = root.querySelector("coss-composer");
  const input = root.querySelector<HTMLElement>("coss-composer-input");
  const popover = root.querySelector("ui-popover");
  const list = root.querySelector<HTMLElement>("coss-composer-list");
  if (!composer || !input || !popover || !list) return;

  // Whether Shift kept the list open after a mention.
  let keptOpen = false;

  const suggest = (query: string) => {
    composer.triggers = [
      { character: "@", items: search(query), filter: null },
    ];
  };
  composer.addEventListener("querychange", (event) => {
    const query = event.detail.value;
    if (!query) keptOpen = false;
    suggest(query?.text ?? "");
  });

  composer.renderItem = (item, el) => {
    const isTag = item.kind === "tag";
    const badges = item.kind === "contact" ? tagsOf(item.label) : [];
    el.innerHTML = `
      ${itemMedia(item)}
      <span class="flex min-w-0 flex-auto ${isTag ? "items-baseline gap-2" : "flex-col"}">
        <span class="max-w-full shrink-0 truncate">${item.label}</span>
        <span class="min-w-0 truncate text-muted-foreground text-xs">
          ${item.description}
        </span>
      </span>
      ${badges.length ? badgeList(badges) : ""}
    `;
  };

  // A tag's chip has its dot, a person's keeps the "@".
  composer.renderToken = (token, el) => {
    const tag = tags.find((entry) => entry.id === token.id);
    el.innerHTML = tag
      ? `<span data-slot="composer-token-icon" aria-hidden="true">${dot(tag, "inline-block size-2")}</span><span data-slot="composer-token-label">${token.label}</span>`
      : `<span data-slot="composer-token-label">${token.trigger}${token.label}</span>`;
  };

  composer.getSuggestionsAnnouncement = (count) =>
    `${count} suggestion${count === 1 ? "" : "s"} available. Use the up and down arrow keys to navigate. Hold Shift while pressing Enter to mention several.`;

  // The text from the "@" to the caret.
  const findQuery = () => {
    const caret = composer.selectionStart;
    if (caret === null) return null;
    const start = composer.text.lastIndexOf("@", caret - 1);
    return start < 0
      ? null
      : { start, caret, text: composer.text.slice(start, caret) };
  };

  // Adds the mention before what is typed, so the same list stays open.
  const mentionAndKeepOpen = ({ id, kind, label }: Item) => {
    const query = findQuery();
    if (!query) return;
    keptOpen = true;
    composer.value = replaceText(composer.value, query.start, query.caret, [
      { type: "mention", id, kind, label, trigger: "@" },
      { type: "text", text: ` ${query.text}` },
    ]);
    const caret = query.caret + `@${label} `.length;
    composer.setSelectionRange(caret, caret);
  };

  input.addEventListener("keydown", (event) => {
    if (event.isComposing || !popover.open) return;
    if (event.key === "Enter" && event.shiftKey) {
      const row = list.querySelector<HTMLButtonElement>("[data-highlighted]");
      const item = items.find(({ id }) => id === row?.value);
      if (!item) return;
      event.preventDefault();
      mentionAndKeepOpen(item);
    } else if (event.key === "Escape" && keptOpen) {
      const query = findQuery();
      if (!query) return;
      event.preventDefault();
      composer.value = replaceText(composer.value, query.start, query.caret);
      composer.setSelectionRange(query.start, query.start);
    }
  });
  list.addEventListener("click", (event) => {
    if (!event.shiftKey) return;
    const row = (event.target as Element).closest<HTMLButtonElement>(
      '[role="option"]',
    );
    const item = items.find(({ id }) => id === row?.value);
    if (!item) return;
    event.preventDefault();
    mentionAndKeepOpen(item);
  });

  composer.addEventListener("submit", () => {
    composer.value = [];
  });
  suggest("");
}
