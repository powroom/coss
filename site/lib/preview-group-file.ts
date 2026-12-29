// The previews of a docs page or a gallery category share one generated
// module (generated/previews/<file>.ts), and a category's cards one file
// of markup (/data/particles/<file>.json). Both are named after the
// page's URL or the category.
export function previewGroupFile(group: string): string {
  return group.replace(/^\//, "").replace(/[^a-z0-9]+/g, "-");
}
