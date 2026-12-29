export type Mount = (root: HTMLElement) => void | (() => void);
export declare const previewGroups: Record<
  string,
  () => Promise<{ scripts: Record<string, Mount> }>
>;
