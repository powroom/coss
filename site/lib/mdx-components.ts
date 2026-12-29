import type { DocPageData } from "./doc-data.ts";
import {
  CODE_SCROLL_BARS,
  codeBlockCommand,
  componentPreview,
  componentSource,
  copyButton,
} from "./components.ts";
import {
  attrString,
  escAttr,
  htmlOf,
  type MdxComponent,
  type MdxProps,
  textOf,
} from "./html.ts";
import { languageIcon } from "./icons.ts";
import { tabs, tabsList, tabsPanel, tabsTab } from "./tabs.ts";
import { scrollArea } from "./ui.ts";
import { cn } from "./utils.ts";

type ComponentMap = Record<string, MdxComponent>;

// The tab a docs page's own tabs open with.
const DEFAULT_TAB = "cli";

function classOf(props: MdxProps): string {
  return typeof props.className === "string" ? props.className : "";
}

function headingId(props: MdxProps): string {
  if (typeof props.id === "string" && props.id) return props.id;
  return textOf(props.children)
    .replace(/ /g, "-")
    .replace(/'/g, "")
    .replace(/\?/g, "")
    .toLowerCase();
}

// An element with the site's classes, and then its own.
function styled(tag: string, ...classes: string[]): MdxComponent {
  return (props) => {
    const attrs = attrString(props, ["className"]);
    const className = escAttr(cn(...classes, classOf(props)));
    return `<${tag}${attrs} class="${className}">${htmlOf(props.children)}</${tag}>`;
  };
}

// A heading that links to itself.
function linkedHeading(tag: string, ...classes: string[]): MdxComponent {
  return (props) => {
    const id = escAttr(headingId(props));
    return `<${tag}${attrString(props, ["className", "id"])}
      class="${escAttr(cn(...classes, classOf(props)))}"
      id="${id}"
    >
      <a
        class="no-underline underline-offset-4 hover:underline"
        href="#${id}"
      >
        ${htmlOf(props.children)}
      </a>
    </${tag}>`;
  };
}

const inlineCode = styled(
  "code",
  "relative rounded-md bg-muted px-[0.3rem] py-[0.2rem] font-mono",
  "text-[.8125rem] text-muted-foreground outline-none",
);
const codePre = styled(
  "pre",
  "w-max min-w-full px-4 py-3.5 text-[.8125rem] outline-none",
  "has-data-[slot=tabs]:w-full has-data-[slot=tabs]:p-0",
  "has-data-highlighted-line:px-0 has-data-line-numbers:px-0",
);
const plainTable = styled("table", "relative w-full border-none text-sm");

export function createMDXComponents(doc: DocPageData): ComponentMap {
  return {
    CodeCollapsibleWrapper: (props) =>
      `<div class="${escAttr(classOf(props))}">${htmlOf(props.children)}</div>`,
    CodeTabs: (props) =>
      tabs(htmlOf(props.children), DEFAULT_TAB, {
        attrs: 'data-installation-tabs="true"',
        className: cn("relative mt-6 w-full", classOf(props)),
      }),
    ComponentPreview: (props) => {
      const name = String(props.name ?? "");
      const data = doc.previews[name] ?? { missing: true as const };
      return componentPreview(name, data, {
        align:
          props.align === "start" || props.align === "end"
            ? props.align
            : "center",
        className: classOf(props),
        hideCode: props.hideCode === true || props.hideCode === "true",
      });
    },
    ComponentSource: (props) => {
      const src = String(props.src ?? "");
      const data = doc.sources[src];
      if (!data) return "";
      return componentSource(data, {
        className: classOf(props),
        collapsible: props.collapsible !== false,
        title: typeof props.title === "string" ? props.title : undefined,
      });
    },
    Step: styled("h3", "mt-8 scroll-m-32 font-medium tracking-tight"),
    Steps: (props) =>
      `<div class="steps [&>h3]:step mb-12 [counter-reset:step] *:[h3]:first:mt-0!">${htmlOf(props.children)}</div>`,
    Tab: (props) =>
      `<div class="${escAttr(classOf(props))}">${htmlOf(props.children)}</div>`,
    Tabs: (props) =>
      tabs(htmlOf(props.children), DEFAULT_TAB, { className: classOf(props) }),
    TabsList: (props) => tabsList(htmlOf(props.children), classOf(props)),
    TabsPanel: (props) => {
      const value = String(props.value ?? "");
      return tabsPanel(
        value,
        htmlOf(props.children),
        value === DEFAULT_TAB,
        cn(
          "relative [&>.steps]:mt-6 [&_h3]:font-medium [&_h3]:text-base",
          "*:[figure]:first:mt-0",
          classOf(props),
        ),
      );
    },
    TabsTab: (props) => {
      const value = String(props.value ?? "");
      return tabsTab(
        value,
        htmlOf(props.children),
        value === DEFAULT_TAB,
        classOf(props),
      );
    },
    a: styled("a", "font-medium text-foreground underline underline-offset-4"),
    blockquote: styled("blockquote", "mt-6 border-l-2 ps-6 italic"),
    code: (props) => {
      if (typeof props.children === "string") return inlineCode(props);
      const npm = props.__npm__;
      const yarn = props.__yarn__;
      const pnpm = props.__pnpm__;
      const bun = props.__bun__;
      if (
        typeof npm === "string" &&
        typeof yarn === "string" &&
        typeof pnpm === "string" &&
        typeof bun === "string"
      ) {
        return codeBlockCommand({ bun, npm, pnpm, yarn });
      }
      const raw = props.__raw__;
      const copy = typeof raw === "string" && raw ? copyButton(raw) : "";
      return `${copy}<code${attrString(props)}>${htmlOf(props.children)}</code>`;
    },
    figcaption: (props) => {
      const language =
        typeof props["data-language"] === "string"
          ? props["data-language"]
          : null;
      const classes = cn(
        "flex items-center gap-2 text-[.8125rem] text-code-foreground",
        "[&_svg]:size-4.5 [&_svg]:text-code-foreground [&_svg]:opacity-70",
        "sm:[&_svg]:size-4",
        classOf(props),
      );
      const attrs = attrString(props, ["className"]);
      const icon = language ? languageIcon(language) : "";
      return `<figcaption${attrs} class="${escAttr(classes)}">
        ${icon}${htmlOf(props.children)}
      </figcaption>`;
    },
    figure: styled("figure"),
    h1: styled("h1", "mt-2 scroll-m-20 font-heading font-semibold text-3xl"),
    h2: linkedHeading(
      "h2",
      "mt-12 scroll-m-20 font-heading font-semibold text-2xl first:mt-0",
      "lg:mt-16 [&+p]:mt-4! *:[code]:text-2xl",
    ),
    h3: linkedHeading(
      "h3",
      "mt-8 scroll-m-20 font-semibold text-lg *:[code]:text-lg",
    ),
    h4: styled("h4", "mt-8 scroll-m-20 font-medium tracking-tight"),
    h5: styled("h5", "mt-8 scroll-m-20 font-medium text-lg tracking-tight"),
    h6: styled("h6", "mt-8 scroll-m-20 font-medium text-base tracking-tight"),
    hr: (props) =>
      `<hr${attrString(props, ["className"])} class="my-4 md:my-8">`,
    img: (props) => {
      const attrs = attrString(props, ["className"]);
      const classes = cn("rounded-md", classOf(props));
      return `<img${attrs} class="${escAttr(classes)}">`;
    },
    li: styled("li", "mt-2"),
    ol: styled("ol", "my-6 ms-6 list-decimal text-muted-foreground"),
    p: styled("p", "not-first:mt-6 text-muted-foreground leading-relaxed"),
    pre: (props) => scrollArea(codePre(props), undefined, CODE_SCROLL_BARS),
    strong: styled("strong", "font-medium text-foreground"),
    table: (props) =>
      scrollArea(plainTable(props), "my-6", " data-scrollbar-gutter"),
    td: styled(
      "td",
      "whitespace-nowrap px-4 py-2 text-left [[align=center]]:text-center",
      "[[align=right]]:text-right",
    ),
    th: styled(
      "th",
      "px-4 py-2 text-left font-medium [[align=center]]:text-center",
      "[[align=right]]:text-right",
    ),
    tr: styled("tr", "m-0 border-b last:border-b-none"),
    ul: styled("ul", "my-6 ms-6 list-disc text-muted-foreground"),
  };
}
