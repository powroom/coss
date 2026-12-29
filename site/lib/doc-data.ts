export type CodeBlockData = {
  title: string;
  language: string;
  code: string;
  highlightedHtml: string;
};

export type PreviewData =
  | { missing: true }
  | {
      missing?: false;
      html: string;
      className?: string;
      codeBlocks: CodeBlockData[];
      css?: { html: string; css: string; codeBlocks: CodeBlockData[] };
    };

export type TocItem = {
  title: string;
  url: string;
  depth: number;
};

type DocLinks = {
  doc?: string;
  api?: string;
};

export type DocPageData = {
  url: string;
  title: string;
  description?: string;
  links?: DocLinks;
  raw: string;
  toc: TocItem[];
  previews: Record<string, PreviewData>;
  sources: Record<string, CodeBlockData>;
};

export type NavItemData = {
  name: string;
  url: string;
  external?: boolean;
};

export type NavGroupData = {
  name: string;
  items: NavItemData[];
};

export type CategoryData = {
  slug: string;
  name: string;
  description?: string;
};

// A particle as the gallery lists and filters it.
export type ParticleEntry = {
  name: string;
  description: string;
  categories: string[];
  registryDependencies?: string[];
  meta?: { className?: string; colSpan?: number };
  /** Has a CSS version beside the Tailwind one. */
  css: boolean;
};

// What its card shows (/data/particles/<category>.json).
export type ParticleMarkup = {
  html: string | null;
  cssHtml: string | null;
  cssText: string | null;
};
