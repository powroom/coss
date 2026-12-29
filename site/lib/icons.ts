import {
  ArrowTurnBackwardIcon,
  Atom01Icon,
  BookOpen02Icon,
  ComputerTerminal02Icon,
  Copy01Icon,
  CssFile01Icon,
  Folder01Icon,
  InformationCircleIcon,
  LabelIcon,
  LayerMask01Icon,
  LinkSquare02Icon,
  Menu09Icon,
  Search01Icon,
  ThirdBracketIcon,
  Tick02Icon,
  Typescript02Icon,
  Cancel01Icon,
} from "@hugeicons/core-free-icons";
import { escAttr } from "./html.ts";

type IconNode = ReadonlyArray<
  readonly [string, Record<string, string | number>]
>;

function kebab(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function iconSvg(
  icon: IconNode,
  options: {
    className?: string;
    strokeWidth?: number;
    ariaHidden?: boolean;
  } = {},
): string {
  const { className, strokeWidth = 1.5, ariaHidden = true } = options;
  const children = icon
    .map(([tag, attrs]) => {
      const rendered = Object.entries(attrs)
        .filter(([key]) => key !== "key")
        .map(([key, value]) => {
          const name = kebab(key);
          const resolved =
            name === "stroke-width" ? String(strokeWidth) : String(value);
          return `${name}="${escAttr(resolved)}"`;
        })
        .join(" ");
      return `<${tag} ${rendered}/>`;
    })
    .join("");
  const cls = className ? ` class="${escAttr(className)}"` : "";
  const hidden = ariaHidden ? ` aria-hidden="true"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"${hidden}${cls}>${children}</svg>`;
}

export const icons = {
  arrowTurnBackward: (className?: string, strokeWidth = 2) =>
    iconSvg(ArrowTurnBackwardIcon, { className, strokeWidth }),
  atom: (className?: string, strokeWidth = 2) =>
    iconSvg(Atom01Icon, { className, strokeWidth }),
  bookOpen: (className?: string, strokeWidth = 2) =>
    iconSvg(BookOpen02Icon, { className, strokeWidth }),
  computerTerminal: (className?: string, strokeWidth = 2) =>
    iconSvg(ComputerTerminal02Icon, { className, strokeWidth }),
  copy: (className?: string, strokeWidth = 2) =>
    iconSvg(Copy01Icon, { className, strokeWidth }),
  informationCircle: (className?: string, strokeWidth = 2) =>
    iconSvg(InformationCircleIcon, { className, strokeWidth }),
  label: (className?: string, strokeWidth = 2) =>
    iconSvg(LabelIcon, { className, strokeWidth }),
  layerMask: (className?: string, strokeWidth = 2) =>
    iconSvg(LayerMask01Icon, { className, strokeWidth }),
  linkSquare: (className?: string, strokeWidth = 2.5) =>
    iconSvg(LinkSquare02Icon, { className, strokeWidth }),
  menu: (className?: string, strokeWidth = 2) =>
    iconSvg(Menu09Icon, { className, strokeWidth }),
  search: (className?: string, strokeWidth = 2) =>
    iconSvg(Search01Icon, { className, strokeWidth }),
  tick: (className?: string, strokeWidth = 2) =>
    iconSvg(Tick02Icon, { className, strokeWidth }),
  x: (className?: string, strokeWidth = 2) =>
    iconSvg(Cancel01Icon, { className, strokeWidth }),
};

// The MCP mark used by the copy-registry button on particle cards.
export function mcpIcon(className?: string): string {
  const cls = className ? ` class="${escAttr(className)}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"${cls}><path d="M10.459 1.562a1.725 1.725 0 0 0-2.407 0L1.635 7.855a.575.575 0 0 1-.925-.18.549.549 0 0 1 .123-.606L7.25.775a2.875 2.875 0 0 1 4.01 0 2.743 2.743 0 0 1 .803 2.36 2.866 2.866 0 0 1 2.406.787l.034.033a2.743 2.743 0 0 1 0 3.934L8.699 13.58a.182.182 0 0 0 0 .262l1.192 1.17a.55.55 0 0 1 0 .786.575.575 0 0 1-.802 0l-1.192-1.169a1.28 1.28 0 0 1 0-1.836L13.7 7.101a1.647 1.647 0 0 0 0-2.36l-.034-.032a1.725 1.725 0 0 0-2.404-.002L6.48 9.396l-.001.001-.065.065a.575.575 0 0 1-.926-.18.549.549 0 0 1 .123-.607l4.849-4.755a1.645 1.645 0 0 0-.002-2.358Z"/><path d="M9.657 3.135a.549.549 0 0 0 0-.786.575.575 0 0 0-.803 0L4.108 7.003a2.743 2.743 0 0 0 0 3.934 2.876 2.876 0 0 0 4.01 0l4.747-4.655a.548.548 0 0 0 0-.787.575.575 0 0 0-.802 0L7.317 10.15a1.725 1.725 0 0 1-2.407 0 1.647 1.647 0 0 1 0-2.36l4.747-4.655Z"/></svg>`;
}

export function languageIcon(language: string): string {
  switch (language) {
    case "json":
      return iconSvg(ThirdBracketIcon, { strokeWidth: 2 });
    case "css":
      return iconSvg(CssFile01Icon, { strokeWidth: 2 });
    case "js":
    case "jsx":
    case "ts":
    case "tsx":
    case "typescript":
      return iconSvg(Typescript02Icon, { strokeWidth: 2 });
    default:
      return iconSvg(Folder01Icon, { strokeWidth: 2 });
  }
}
