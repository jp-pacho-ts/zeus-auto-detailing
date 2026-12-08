import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
const source = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
test("launch: the landing is the public homepage and /services; the old preview redirects to /", () => {
  for (const path of ["src/app/page.tsx", "src/app/services/page.tsx"]) {
    const page = source(path);
    assert.match(page, /LandingPage/);
    assert.doesNotMatch(page, /getStaffSession|loadAdminPreview|notFound|index: false|ComingSoon/);
  }
  assert.match(source("src/app/preview/landing/page.tsx"), /permanentRedirect\("\/"\)/);
  assert.doesNotMatch(source("src/components/landing/landing-lifecycle.tsx"), /pagehide|pageshow|location.reload|auth\/session/);
  assert.doesNotMatch(source("src/proxy.ts"), /previewCookiePresent/);
});
test("the old home video stays without player controls", () => {
  assert.doesNotMatch(source("src/components/home/home-video.tsx"), /Pause video|Play video/);
});

test("unverified booking slots are never presented as shop opening hours", () => {
  assert.doesNotMatch(source("src/server/landing/status.ts"), /timeSlot\.findMany/);
  const page = source("src/components/landing/landing-page.tsx");
  assert.match(page, /Call \{brandConfig\.displayPhone\} to confirm hours/);
  assert.doesNotMatch(page, /operatingSchedule|Saved opening hours|Saved shop schedule/);
});
