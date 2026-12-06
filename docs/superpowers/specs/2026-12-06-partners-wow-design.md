# Partners page: Nexus tint and a cinematic showcase

Date: 2026-12-06. Page: `/preview/partners`. Branch: `jp-pacho-ts/partners-on-dev`.

## Intent

The owner wants the partners page to have far more "wow" and to add Nexus Tint Philippines, the window film Zeus
installs, with the six shade photos the owner supplied. The middle of the page (Kenzo, Arcane, Eclipse) currently
reads like a datasheet: tall spec lists beside a small photo, with no motion.

## Goals

- Nexus joins the page as a third brand, with its six films, linked to the Window tint service.
- A scroll-driven tint scene: the same car window crossfades through the six shades in place.
- Each coating opens with a full-screen reveal: the bottle comes out of the dark, the name fills the screen and its
  key numbers count up.
- The new parts reuse the landing's GSAP style, tokens and fonts so the page still reads as one site.

## Non-goals and anti-goals

- No redesign of the landing, header, footer or other pages.
- No invented specs. Only Eclipse and Ice Blue have published numbers (nexustint.ph); the other four films show name
  and photo only until the owner supplies their sheets.
- No selling: the products are still shown as what Zeus uses in its services.
- Motion must never hide content: phones, tablets and reduced-motion get a plain stacked layout with everything readable.

## Approaches considered

1. **Cinematic showcase (picked by the owner 2026-12-06).** Pinned tint crossfade and full-screen coating reveals on
   desktop, stacked fallback elsewhere. Biggest wow where the content is strongest, same GSAP stack as the landing.
2. Polish in place: parallax, count-ups and staggers on the current sections plus a tint gallery. Safer, little wow.
3. One horizontal gallery for everything. Most dramatic, but breaks consistency with the landing and is weak on phones.

## Design

**Order:** Hero, About, Who makes them (3 brands), The coatings we apply, Kenzo, Arcane, Eclipse, **Window film (new)**,
How we apply a coating, Gallery, closing band, footer.

**Copy changes:** hero sub becomes "The coatings and window films we use at Zeus". About h2 becomes "Products we trust
on your car." Facts gain "Films: 6 Nexus shades". Metadata description names Nexus. The "We do not sell the products."
line stays.

**Brands:** add Nexus (origin Korea): "A Korean window-film brand made by NEXFIL and sold here by Nexus Tint
Philippines. Its films carry a 10-year warranty, as nexustint.ph states." Logo shown in the tint section.

**Tint scene (`section#tint`):**
- Desktop (>=1024px, >=700px tall, motion allowed): the section pins for about 6 x 60svh. Six photos sit stacked in one
  frame; scroll crossfades them in order NEX 85R, Ice Blue, NEX 65, Choco Black, Cold Black, Eclipse (light to dark).
  A large shade name rises in per photo, a counter reads 01/06, and a list of the six names marks the active one.
- Eclipse and Ice Blue show their published VLT, IR, UV and TSER values; the other four show name only.
- Fallback: a grid of six cards (photo, name, specs where known).
- Link: "Applied in our window tint service" to the Window tint category on `/preview/services`.
- Nexus Eclipse uses the anchor `nexus-eclipse` so it never collides with the Eclipse coating (`#eclipse`).

**Coating reveals:** each coating section gets a 100svh opening panel: the coating photo full-bleed, starting dark and
scaled up, settling to full brightness as it scrolls in; the name in display type rising through a mask; two headline
numbers counting up once (Kenzo 10H / 5 years, Arcane 9H / 4 years, Eclipse 7 years). The existing specs, awards and
background follow below unchanged. Fallback: the panel shows its final state with no motion.

**Code shape:** partners-only scenes live in a new `partners-scenes.ts` (`mountTintScene`, `mountCoatingReveals`),
mounted from `LandingLifecycle` behind the same `gsap.matchMedia` conditions as the workshop scene; they no-op when
their elements are absent, so the landing is unaffected. Photos become stripped WebPs in `public/media/partners/`
(`nexus-*.webp`), under the existing photo-file test.

## Risks

- The shade photos are 875 x 575. Full-bleed at 1440px would look soft, so the tint frame is capped at about 1100px
  wide on a dark stage rather than edge to edge. Higher-resolution originals would allow full-bleed.
- Two of the six frames are cropped slightly differently, so the crossfade shows a small shift; acceptable unless the
  owner has aligned originals.

## Left to the builder

Exact timings and easings (match the landing's), spacing, the count-up formatting, and test wording.

## Waiting on the owner

- Specs for NEX 65, Cold Black, Choco Black and NEX 85R (VLT, IR, UV, TSER), if the page should show them.
- Higher-resolution shade photos, if available.
