"use client";
import { setSpotVersions } from "@/lib/site-media";

// Website CMS picture versions (spotSrc's ?v=) for the client components after it. Rendered first on the page, it sets them
// during render, so the server's HTML and the browser's hydration build the same URLs.
export function SpotVersions({ versions }: { versions: Record<string, string> }) {
  setSpotVersions(versions);
  return null;
}
