# Partners page: Nexus tint and cinematic showcase, implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (AGENTS.md forbids launching subagents in this project). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Nexus Tint Philippines with a pinned six-shade window crossfade, and open each coating with a full-screen reveal, on `/preview/partners`.

**Architecture:** Static markup in `partners-page.tsx` renders every final state (no-JS, phones and reduced motion read it as is). Desktop motion lives in a new `partners-scenes.ts`, mounted from `LandingLifecycle` inside `gsap.matchMedia` blocks; each mount returns a cleanup and no-ops when its elements are absent, so the landing is unaffected.

**Tech Stack:** Next.js 16, React 19, GSAP + ScrollTrigger (already installed), sharp (already installed), node:test with `renderToStaticMarkup`.

**Spec:** `docs/superpowers/specs/2026-12-06-partners-wow-design.md`

## Global Constraints

- No invented specs: only Eclipse (1095: VLT 10%, IRR 92%, UVR 99%, TSER 72%; 3095: VLT 30%, IRR 92%, UVR 99%, TSER 70%) and Ice Blue (1090: VLT 10%, IRR 95%, UVR 99%, TSER 65%; 2590: VLT 25%, IRR 93%, UVR 99%, TSER 63%) carry numbers, source https://nexustint.ph/eclipse and https://nexustint.ph/ice-blue.
- Products are shown as what Zeus uses, never for sale; "We do not sell the products." stays.
- Shade order: NEX 85R, Ice Blue, NEX 65, Choco Black, Cold Black, Eclipse.
- Nexus Eclipse anchor is `nexus-eclipse`; the coating keeps `#eclipse`.
- Tint link target: `` `${SERVICES_HOME}#${categoryAnchor("TINT")}` `` (= `/preview/services#category-tint`).
- Motion only under `(min-width: 1024px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)` for pinned scenes, `(min-width: 768px) and (prefers-reduced-motion: no-preference)` for reveals.
- Photos: WebP in `public/media/partners/`, VP8-only, under 250 KB, every file used (existing test).
- Tint frame max width 1100px (sources are 875 x 575).
- Gold pill count stays 3.

## Review Focus

1. Phones, tablets and reduced motion: all six shade names and photos readable, none left at opacity 0. Test in Task 4 (QA faded/opacity check at 390 and reduced motion).
2. Desktop resized to phone after the scene mounted: cleanup restores every shade photo to visible. Test in Task 4 (resize 1440 to 390, check opacity).
3. No-JS / SSR: count-up numbers render their final value ("10H", "5"), never 0. Test in Task 3.
4. Duplicate ids after adding Nexus Eclipse. Test in Task 1 (every `id="..."` unique).
5. Keyboard: the tint link and coating links stay reachable and visible while pinned. Test in Task 4 (Tab to the tint link, it is in the viewport).

---

### Task 1: Nexus brand, films data, tint section markup and photos

**Files:**
- Modify: `src/components/landing/partners-page.tsx` (BRANDS, new `NEXUS_FILMS`, hero sub, about copy and facts, new `section#tint` after the coating sections)
- Modify: `src/components/landing/landing.css` (append `.partners-tint*` static styles)
- Modify: `src/app/preview/partners/page.tsx` (metadata description names Nexus window film)
- Create: `public/media/partners/nexus-{85r,ice-blue,65,choco-black,cold-black,eclipse,logo}.webp`
- Test: `src/components/landing/partners-page.test.ts`

**Interfaces:**
- Produces: `export const NEXUS_FILMS: readonly { slug: string; name: string; photo: string; alt: string; specs: readonly (readonly [code: string, vlt: string, irr: string, uvr: string, tser: string])[] }[]`
- Produces markup: `section#tint.partners-tint` > `.partners-tint-stage` > `.partners-tint-frame` holding six `figure.partners-tint-shot[data-shade=<slug>]` (img + figcaption name), `ol.partners-tint-names` (six `li`), counter `<b data-tint-shot>01</b><span>/</span>06`; specs as `table.partners-tint-specs` inside the Eclipse and Ice Blue figures; card ids `nexus-<slug>`.

- [ ] **Step 1: Write the failing tests** in `partners-page.test.ts`:

```ts
test("partners: Nexus window film, six shades, published specs only", () => {
  const html = page();
  const tint = html.slice(html.indexOf('<section id="tint"'), html.indexOf('<section id="process"'));
  assert.deepEqual([...tint.matchAll(/data-shade="([a-z0-9-]+)"/g)].map((m) => m[1]), ["nexus-85r", "ice-blue", "nexus-65", "choco-black", "cold-black", "nexus-eclipse"]);
  assert.match(tint, /<b data-tint-shot="true">01<\/b><span>\/<\/span>06/);
  assert.equal(tint.match(/class="partners-tint-specs"/g)?.length, 2);
  assert.match(tint, /<td>1095<\/td><td>10%<\/td><td>92%<\/td><td>99%<\/td><td>72%<\/td>/);
  assert.match(tint, /<td>2590<\/td><td>25%<\/td><td>93%<\/td><td>99%<\/td><td>63%<\/td>/);
  assert.match(tint, /href="\/preview\/services#category-tint">Applied in our window tint service/);
  const brands = html.slice(html.indexOf('<section id="brands"'), html.indexOf('<section id="coatings"'));
  assert.match(brands, /<span>Korea<\/span>Nexus Tint Philippines<\/h3><p>A Korean window-film brand made by NEXFIL/);
  assert.match(html, /The coatings and window films we use at Zeus/);
  assert.match(html, /We do not sell the products\./);
});

test("partners: every id on the page is unique", () => {
  const ids = [...page().matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
});
```

- [ ] **Step 2: Run and confirm both fail**

Run: `node --require ./src/server/__tests__/register.cjs --test src/components/landing/partners-page.test.ts`
Expected: FAIL on the Nexus test (no `section#tint`); the id test may already pass.

- [ ] **Step 3: Convert the photos.** Script in the scratchpad using `node_modules/sharp`, sources in `C:/Users/User/Downloads/` (`nex-85r.jpg`, `iceblue.jpg`, `nex-65.jpg`, `choco black.jpg`, `cold black.jpg`, `eclipse.jpg`, `nexus_logo.jpg`), `.webp({ quality: 82 })`, no `withMetadata`, keep source size.

- [ ] **Step 4: Implement.** `NEXUS_FILMS` in the shade order with the Global Constraints values; BRANDS gains `{ origin: "Korea", name: "Nexus Tint Philippines", text: "A Korean window-film brand made by NEXFIL and sold here by Nexus Tint Philippines. Its films carry a 10-year warranty, as nexustint.ph states." }`; hero sub "The coatings and window films we use at Zeus"; about h2 "Products we trust on your car."; about copy names Nexus; facts gain `Films: 6 Nexus shades`; `section#tint` heading eyebrow "Nexus Tint Philippines" with the logo, h2 "The window film we install." and the tint link. Static CSS: frame `max-width:1100px`, aspect 875/575, shots stacked in a grid cell on desktop, a two-column card grid below 1024px.

- [ ] **Step 5: Run the tests and confirm all pass** (same command; also the photo-file test). Expected: PASS.

- [ ] **Step 6: Commit** `feat(landing): partners page adds Nexus window film`.

### Task 2: Pinned tint crossfade

**Files:**
- Create: `src/components/landing/partners-scenes.ts`
- Modify: `src/components/landing/landing-lifecycle.tsx` (mount next to `mountCareScene`)
- Modify: `src/components/landing/landing.css` (`.partners-tint.is-motion-scene` pinned styles)

**Interfaces:**
- Consumes: `careShotIndexAtProgress(progress, count)` from `./landing-scene-model`; markup from Task 1.
- Produces: `export function mountTintScene(section: HTMLElement): (() => void) | undefined`.

- [ ] **Step 1: Implement `mountTintScene`.** Adds `is-motion-scene` (section height `calc(var(--shades) * 60svh + 100svh)`, sticky 100svh stage), one scrubbed timeline (`start: "top top"`, `end: "bottom bottom"`, `scrub: .4`): shot i+1 fades in over shot i (opacity 0 to 1, scale 1.04 to 1) while its figcaption rises through a mask; `onUpdate` writes `careShotIndexAtProgress` + 1 into `[data-tint-shot]` and `aria-current` on the matching `li`. Cleanup kills the timeline, clears inline styles, removes the class and resets the counter to `01`.

- [ ] **Step 2: Mount it** in `LandingLifecycle` under the pinned-scene media query: `const tint = root.querySelector<HTMLElement>("#tint"); return tint ? mountTintScene(tint) : undefined;`

- [ ] **Step 3: Verify** `npm run typecheck` (exit 0) and the partners test file (PASS). Motion itself is checked in Task 4.

- [ ] **Step 4: Commit** `feat(landing): partners tint crossfade scene`.

### Task 3: Coating reveal panels with count-up

**Files:**
- Modify: `src/components/landing/partners-page.tsx` (`stats` per coating, `.partners-reveal` panel at the top of each coating section)
- Modify: `src/components/landing/partners-scenes.ts` (add `mountCoatingReveals`)
- Modify: `src/components/landing/landing-lifecycle.tsx`, `src/components/landing/landing.css`
- Test: `src/components/landing/partners-page.test.ts`

**Interfaces:**
- Produces data: `stats: readonly (readonly [value: number, unit: string, label: string])[]` on each coating: Kenzo `[[10, "H", "Hardness"], [5, " years", "Protection"]]`, Arcane `[[9, "H", "Hardness"], [4, " years", "Protection"]]`, Eclipse `[[7, " years", "Protection, as labelled"]]`.
- Produces markup: `.partners-reveal` > img + h2 name + `dl.partners-reveal-stats` with `<dd><span data-count="10">10</span>H</dd>`.
- Produces: `export function mountCoatingReveals(root: HTMLElement): () => void`.

- [ ] **Step 1: Write the failing test**

```ts
test("partners: coating reveals render final numbers without script", () => {
  const html = page();
  assert.equal(html.match(/class="partners-reveal"/g)?.length, 3);
  assert.match(html, /<span data-count="10">10<\/span>H/);
  assert.match(html, /<span data-count="4">4<\/span> years/);
  assert.match(html, /<span data-count="7">7<\/span> years/);
  assert.doesNotMatch(html, /data-count="\d+">0</);
});
```

- [ ] **Step 2: Run, confirm FAIL** (no `partners-reveal`).

- [ ] **Step 3: Implement** the panel (100svh, full-bleed photo, display-size name; the coating's h2 id moves to the panel heading so there is still one h2 per coating) and `mountCoatingReveals`: per `.partners-reveal`, scrubbed from `top bottom` to `top top`: img `scale 1.25, brightness(.15)` to `scale 1, brightness(1)`; name `yPercent 100, clip` to shown; once on `top 60%`, each `[data-count]` tweens 0 to its value with `snap: { textContent: 1 }`. Cleanup reverts tweens and restores each span's text to its `data-count`. Mount under `(min-width: 768px) and (prefers-reduced-motion: no-preference)`.

- [ ] **Step 4: Run tests and `npm run typecheck`, confirm PASS / exit 0.**

- [ ] **Step 5: Commit** `feat(landing): partners coating reveals`.

### Task 4: Gates and browser QA

**Files:**
- Modify (scratchpad only): `qa.cjs` gains a `#tint` check block.

- [ ] **Step 1: Full gates.** `npm test` (expect only the known `admin-layout` failure), `npm run typecheck` 0, `npm run lint` 0, synthetic-env `next build` 0.
- [ ] **Step 2: Browser QA** on `next start` 3105 at 390/768/1280/1440, motion on and reduced: existing checks PASS, axe clean, plus:
  - at 390 and reduced motion, all six `.partners-tint-shot img` have computed opacity 1 and are loaded after scrolling to them;
  - at 1440, scrolling through `#tint` moves the counter 01 to 06 and the visible shot changes;
  - resize the 1440 page to 390 after the scene ran: all six shots opacity 1, no `is-motion-scene` on `#tint`;
  - Tab to the tint link: its rect is inside the viewport;
  - coating reveal numbers end at 10, 5, 9, 4, 7.
- [ ] **Step 3: Screenshots** of each shade at 1440 and the three reveals, read and checked by eye.
- [ ] **Step 4: Commit** any fixes; report to the owner with screenshots, no push without "ship it".
