import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { websiteText } from "@/lib/website-copy";
import { join } from "node:path";
const source = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
test("launch: / is the landing and /services, /about, /ourwork, /partners are public and indexable; old preview paths redirect", () => {
  for (const path of ["src/app/page.tsx", "src/app/services/page.tsx", "src/app/services/[slug]/page.tsx", "src/app/about/page.tsx", "src/app/ourwork/page.tsx", "src/app/partners/page.tsx"]) assert.doesNotMatch(source(path), /getStaffSession|loadAdminPreview|index: false|ComingSoon/, path);
  assert.match(source("src/app/page.tsx"), /<LandingPage /);
  assert.match(source("src/app/preview/landing/page.tsx"), /permanentRedirect\("\/"\)/);
  assert.match(source("src/app/preview/services/page.tsx"), /permanentRedirect\("\/services"\)/);
  for (const p of ["about", "ourwork", "partners"]) assert.match(source(`src/app/preview/${p}/page.tsx`), new RegExp(`permanentRedirect\\("/${p}"\\)`), p);
  assert.doesNotMatch(source("src/components/landing/landing-lifecycle.tsx"), /pagehide|pageshow|location.reload|auth\/session/);
  assert.doesNotMatch(source("src/proxy.ts"), /previewCookiePresent/);
});
test("the old home video stays without player controls", () => {
  assert.doesNotMatch(source("src/components/home/home-video.tsx"), /Pause video|Play video/);
});

test("unverified booking slots are never presented as shop opening hours", () => {
  assert.doesNotMatch(source("src/server/landing/status.ts"), /timeSlot\.findMany/);
  const page = source("src/components/landing/landing-page.tsx");
  assert.match(page, /landing\.hero\.call.*brandConfig\.displayPhone.*landing\.hero\.to-confirm-hours/);
  assert.equal(websiteText({}, "landing.hero.call"), "Call");
  assert.equal(websiteText({}, "landing.hero.to-confirm-hours"), "to confirm hours.");
  assert.doesNotMatch(page, /operatingSchedule|Saved opening hours|Saved shop schedule/);
});
