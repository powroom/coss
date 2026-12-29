import { isValidRegistryCategory } from "../meta/registry-categories.ts";
import { previewGroupFile } from "./lib/preview-group-file.ts";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

// The build has a page for each category of the gallery, with its cards in the
// HTML (src/particles.njk). cloudflare.config.ts sends only /particles here;
// every other request goes straight to the static files.
export default {
  fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const tag = url.searchParams.get("tags") ?? "";
    if (!isValidRegistryCategory(tag)) return env.ASSETS.fetch(request);
    url.pathname = `/particles/${previewGroupFile(tag)}`;
    return env.ASSETS.fetch(new Request(url, request));
  },
};
