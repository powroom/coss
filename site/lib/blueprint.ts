import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

type Artwork = {
  notFound: string;
  particlesBlueprint: string;
  primitivesBlueprint: string;
  thumbnails: Record<string, string | null>;
};

let cached: Artwork | null = null;

function readArt(file: string): string {
  return readFileSync(
    path.join(import.meta.dirname, "../assets/art", file),
    "utf8",
  );
}

export function artwork(): Artwork {
  if (!cached) {
    const thumbnailsDir = path.join(
      import.meta.dirname,
      "../assets/art/thumbnails",
    );
    const thumbnails: Record<string, string | null> = {};
    for (const file of readdirSync(thumbnailsDir).sort()) {
      if (!file.endsWith(".html")) continue;
      thumbnails[file.replace(/\.html$/, "")] = readFileSync(
        path.join(thumbnailsDir, file),
        "utf8",
      );
    }
    cached = {
      notFound: readArt("static/not-found.html"),
      particlesBlueprint: readArt("static/particles.html"),
      primitivesBlueprint: readArt("static/primitives.html"),
      thumbnails,
    };
  }
  return cached;
}

// The static drawing, replaced by the animated drawing once the client
// marks the wrapper live (see client/blueprint.ts and
// client/blueprint.css).
export function blueprint(staticHtml: string, animatedSrc: string): string {
  return `<div class="relative w-full select-none bp-drawing" data-blueprint>
    <div class="pointer-events-none bp-original">${staticHtml}</div>
    <div
      class="pointer-events-none absolute inset-0 bp-animation"
      data-blueprint-src="${animatedSrc}"
    ></div>
  </div>`;
}
