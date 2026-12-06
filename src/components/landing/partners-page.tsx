import type { CSSProperties } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUpRight, Award, BadgeCheck } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { LandingHeader } from "./landing-header";
import { LandingHeroAction } from "./landing-hero-action";
import { LandingFooter } from "./landing-footer";
import { LandingLifecycle } from "./landing-lifecycle";
import { categoryAnchor, categoryHref, SERVICES_HOME } from "./landing-pages";
import { bookingAction } from "./landing-model";
import "./landing.css";

const LANDING = "/preview/landing";
const COATING_SERVICE = categoryHref("graphene-coating");
const TINT_SERVICE = `${SERVICES_HOME}#${categoryAnchor("TINT")}`;
const media = (slug: string) => `/media/partners/${slug}.webp`;

// Copy from the owner's brief (2026-12-02). Eclipse has no supplied brief: only what its own label prints.
// Owner 2026-12-03: these are the products the team applies in its services; Zeus does not sell them.
// background: owner-approved research (2026-12-04) from IGL Coatings' own pages and press; no independent tests.
export const PARTNER_COATINGS = [
  {
    slug: "kenzo", name: "Kenzo", brand: "IGL Coatings", photo: "kenzo-base", photoAlt: "Kenzo base bottle, graphene reinforced, by IGL Coatings",
    reveal: "kenzo-base-angle", revealAlt: "Kenzo base bottle lying beside the IGL Coatings card holder", stats: [[10, "H", "Hardness"], [5, " years", "Protection"]],
    line: "A multi-award-winning graphene-reinforced ceramic coating.",
    specs: [["Hardness", "10H pencil"], ["Protection", "Up to 5 years"], ["Formula", "Graphene reinforced"], ["Water spots", "Better resistance"], ["Finish", "High gloss, water beads off"]],
    awards: [
      ["International Innovation Awards (IIA) 2021", "Gold Medal for Green Technology"],
      ["Croatian International Award of Merit 2021", "Recognition for innovation"],
      ["iCAN 2021", "Gold Award"],
      ["iCAN 2021", "Top 10 Best Invention Awards"],
      ["iCAN 2021", "Special Award by TISIAS"],
      ["MTE 2021 and 2022", "Gold Award"],
      ["ITEX 2023", "Silver Medal"],
    ],
    certification: "GRAPHENE Verified Mark, issued by NanoVerify Malaysia under Malaysia's Ministry of Science, Technology and Innovation (MOSTI).",
    background: "Kenzo first launched at the SEMA Show in Las Vegas in 2015. IGL Coatings added graphene to the formula in 2021, which raised its rated protection from 4 to 5 years. Its 10H hardness is measured with the standard pencil hardness test (ASTM D3363).",
  },
  {
    slug: "arcane", name: "Arcane", brand: "IGL Coatings", photo: "arcane", photoAlt: "Arcane Graphene bottle by IGL Coatings on its red box",
    reveal: "arcane-angle", revealAlt: "Arcane bottle resting on its box beside a green edge", stats: [[9, "H", "Hardness"], [4, " years", "Protection"]],
    line: "A single-layer graphene ceramic coating with international awards.",
    specs: [["Hardness", "9H"], ["Protection", "Up to 4 years"], ["Technology", "Graphene Infinite"], ["Application", "Single layer"], ["Resistance", "Water spots and chemicals"], ["Finish", "High gloss, water beads off"], ["Formula", "Low-carbon graphene"]],
    awards: [
      ["SEMA Show 2024", "New Product Global Media Award, chosen from more than 2,000 new products shown in Las Vegas"],
      ["Automechanika Dubai Awards 2025", "Highly Commended, Sustainable Product of the Year"],
    ],
    certification: null,
    background: "Arcane uses Graphene Infinite, a graphene additive IGL Coatings developed with PETRONAS. The graphene is made from coke, a waste product of oil refining, which is why IGL calls the formula low-carbon.",
  },
  {
    slug: "eclipse", name: "Eclipse", brand: "Intergalactic Chemicals", photo: "eclipse", photoAlt: "Eclipse Graphene Coating bottle by Intergalactic Chemicals on its box",
    reveal: "eclipse-angle", revealAlt: "Eclipse Graphene Coating box, up to 7 years protection", stats: [[7, " years", "Protection, as labelled"]],
    line: "A graphene coating. Its label states up to 7 years of protection.",
    specs: [["Type", "Graphene coating"], ["Protection", "Up to 7 years, as printed on the label"]],
    awards: [], certification: null, background: null,
  },
] as const;

// Research 2026-12-04: IGL Coatings' about pages; Intergalactic Chemicals has no official site, only its dealers' pages.
const BRANDS = [
  { origin: "Malaysia", name: "IGL Coatings", text: "A Malaysian maker of low-VOC ceramic coatings, used in more than 50 countries. Kenzo and Arcane are two of its graphene coatings." },
  { origin: "Philippines", name: "Intergalactic Chemicals", text: "A Philippine car-care brand of detailing chemicals and coatings. Eclipse is its graphene coating." },
  { origin: "Korea", name: "Nexus Tint Philippines", text: "A Korean window-film brand made by NEXFIL and sold here by Nexus Tint Philippines. Its films carry a 10-year warranty, as nexustint.ph states." },
] as const;

// Owner 2026-12-06: the six Nexus shades Zeus installs, with the owner's photos, light to dark. Specs only where
// nexustint.ph publishes them (/eclipse, /ice-blue, read 2026-12-06): [code, VLT, IR rejected, UV rejected, TSER].
export const NEXUS_FILMS = [
  { slug: "nexus-85r", name: "NEX 85R", photo: "nexus-85r", alt: "Car side window with NEX 85R film, a light green tint", specs: [] },
  { slug: "ice-blue", name: "Ice Blue", photo: "nexus-ice-blue", alt: "Car side window with Ice Blue film, a deep blue tint", specs: [["1090", "10%", "95%", "99%", "65%"], ["2590", "25%", "93%", "99%", "63%"]] },
  { slug: "nexus-65", name: "NEX 65", photo: "nexus-65", alt: "Car side window with NEX 65 film, a smoky grey tint", specs: [] },
  { slug: "choco-black", name: "Choco Black", photo: "nexus-choco-black", alt: "Car side window with Choco Black film, a dark tint", specs: [] },
  { slug: "cold-black", name: "Cold Black", photo: "nexus-cold-black", alt: "Car side window with Cold Black film, a dark cool-toned tint", specs: [] },
  { slug: "nexus-eclipse", name: "Eclipse", photo: "nexus-eclipse", alt: "Car side window with Nexus Eclipse film, a black tint with a deep-blue hue", specs: [["1095", "10%", "92%", "99%", "72%"], ["3095", "30%", "92%", "99%", "70%"]] },
] as const;

// Research 2026-12-04: IGL technical data sheets Ecocoat Kenzo 154303 v1.18 (2023-09-07) and Ecocoat Arcane 154387 v1.00
// (2024-09-18), and IGL's Strip blog post (2024-10-28). Eclipse has no published sheet, so the timings name Kenzo and Arcane only.
const STEPS = [
  { name: "Wash", photo: "kit-box", alt: "Kenzo kit in its green box: base and top bottles, Strip spray and applicator block", text: "We wash the car and use an iron remover to dissolve iron fallout. A coating bonds chemically to the paint, so how long it lasts depends on how clean the paint is." },
  { name: "Polish", photo: "kenzo-base-angle", alt: "Kenzo base bottle lying beside the IGL Coatings card holder", text: "We machine-polish the paint to remove bonded grime and any old coating or wax. IGL's data sheets recommend this before Kenzo or Arcane goes on." },
  { name: "Prep", photo: "strip", alt: "Strip panel-prep spray by IGL Coatings", text: "We dry the car and wipe every panel with a prep spray such as IGL's Strip to lift polish residue, wax and oils. The coating goes on right after, before dust can settle." },
  { name: "Apply", photo: "kenzo-trio", alt: "Kenzo base, Strip panel-prep spray and Kenzo top side by side", text: "Out of direct sun and on a cool panel, a few drops go on the applicator. We spread them up and down, then side to side, in overlapping sections: about 3 by 3 feet for Kenzo, 1 by 1 foot for Arcane." },
  { name: "Level", photo: "arcane-angle", alt: "Arcane bottle resting on its box beside a green edge", text: "When the film starts to drag, we buff it level with a clean microfiber cloth: after 5 to 10 minutes for Kenzo's base, 3 to 5 minutes for Arcane and 30 seconds to 2 minutes for Kenzo's top." },
  { name: "Cure", photo: "kenzo-top", alt: "Kenzo top bottle with a white cap", text: "Kenzo's base cures for 2 hours before its top layer goes on. The car then stays dry for about 4 hours after Kenzo, or 2 hours after Arcane. Full cure takes 3 to 5 days." },
  { name: "Aftercare", photo: "arcane-label", alt: "Arcane box label: hybrid polysiloxane graphene ceramic coating", text: "Until the coating has fully cured, rinse it with plain water only. After that, use a gentle car shampoo: IGL advises cleaners between pH 3 and 9, and no harsh or caustic products." },
] as const;

const GALLERY = [
  ["strip", "Strip panel-prep spray by IGL Coatings"],
  ["eclipse-angle", "Eclipse Graphene Coating box, up to 7 years protection"],
  ["arcane-angle", "Arcane bottle resting on its box beside a green edge"],
  ["kenzo-top", "Kenzo top bottle with a white cap"],
  ["strip-angle", "Strip bottle in the kit, bio-surfactant 0.5 % panel-prep spray"],
  ["kenzo-base-angle", "Kenzo base bottle lying beside the IGL Coatings card holder"],
  ["arcane-label", "Arcane box label: hybrid polysiloxane graphene ceramic coating"],
  ["eclipse-box", "Eclipse Graphene Coating box with the bottle"],
] as const;

// Built from the /preview/landing sections (hero, About frame, concern list, workshop scene, gallery, closing band, footer) so both pages read as one site.
export function PartnersPage() {
  const booking = bookingAction();
  const tel = `tel:${brandConfig.contactPhone.replace(/\s/g, "")}`;
  return <div className="landing" data-landing-preview>
    <a className="landing-skip" href="#landing-main">Skip to content</a>
    <div className="landing-preview-note">Website preview</div>
    <div className="landing-progress" aria-hidden="true" />
    <LandingHeader logo={brandConfig.logoUrl} label={booking.label} href={booking.href} />
    <main id="landing-main">
      <section id="top" className="landing-hero" aria-labelledby="landing-hero-title">
        <div className="landing-hero-art">
          <div className="landing-hero-photo"><div className="landing-video-frame"><Image src={media("hero-kit")} alt="" width={1600} height={1067} sizes="100vw" priority /></div></div>
        </div>
        <div className="landing-wrap landing-hero-copy">
          <h1 id="landing-hero-title">
            <span className="landing-hero-line"><span>Our partners<span className="landing-gold-dot">.</span></span></span>{" "}
            <span className="landing-hero-line landing-hero-sub"><span>The coatings and window films we use at Zeus</span></span>
          </h1>
          <a className="landing-scroll-cue" href="#about" aria-label="Meet the brands we work with"><span>Meet the brands</span><ArrowDown aria-hidden="true" /></a>
          <div className="landing-hero-bar">
            <div id="landing-hero-actions" className="landing-actions"><LandingHeroAction href={booking.href} label={booking.label} /><a className="landing-hero-manage" href={COATING_SERVICE}>Graphene coating<ArrowUpRight aria-hidden="true" /></a></div>
          </div>
        </div>
      </section>

      <section id="about" className="landing-about" aria-labelledby="landing-about-title" tabIndex={-1}>
        <div className="landing-about-frame">
          <div className="landing-about-photo"><Image src={media("kenzo-card")} alt="IGL Coatings card: Kenzo, graphene reinforced, in a green and black card holder" width={1600} height={1067} sizes="100vw" /></div>
          <div className="landing-wrap landing-about-heading">
            <p className="landing-eyebrow">Partnership</p>
            <h2 id="landing-about-title">Products we trust on your car<span className="landing-gold-dot">.</span></h2>
          </div>
        </div>
        <div className="landing-wrap landing-about-copy">
          <p className="landing-about-lead">The coatings and window films our team applies in our services.</p>
          <p>We work with IGL Coatings, Intergalactic Chemicals and Nexus Tint Philippines. These are the products we use in the shop. We do not sell the products.</p>
          <p>Kenzo and Arcane have won international awards for innovation. Each coating below lists its specifications and awards.</p>
          <a className="landing-text-link" href={COATING_SERVICE}>Explore graphene coating<ArrowUpRight aria-hidden="true" /></a>
          <dl className="landing-about-facts">
            <div><dt>Brands</dt><dd>IGL Coatings · Intergalactic Chemicals · Nexus</dd></div>
            <div><dt>Coatings</dt><dd>Kenzo · Arcane · Eclipse</dd></div>
            <div><dt>Films</dt><dd>6 Nexus shades</dd></div>
            <div><dt>Used in</dt><dd>Graphene coating and window tint</dd></div>
          </dl>
        </div>
      </section>

      <section id="brands" className="landing-section partners-brands" aria-labelledby="partners-brands-title">
        <div className="landing-wrap landing-section-heading"><div><p className="landing-eyebrow">The brands</p><h2 id="partners-brands-title">Who makes them<span className="landing-gold-dot">.</span></h2></div></div>
        <div className="landing-wrap landing-concern-list">{BRANDS.map((b) => (
          <article className="landing-concern" key={b.name}>
            <h3><span>{b.origin}</span>{b.name}</h3>
            <p>{b.text}</p>
          </article>
        ))}</div>
      </section>

      <section id="coatings" className="landing-concerns" aria-labelledby="landing-concerns-title">
        <div className="landing-concerns-frame">
          <div className="landing-concerns-photo"><Image src={media("kenzo-trio-tall")} alt="Kenzo base, Strip and Kenzo top in front of the IGL Coatings box" width={1067} height={1600} sizes="100vw" /></div>
          <div className="landing-wrap landing-concerns-heading">
            <h2 id="landing-concerns-title">The coatings we apply<span className="landing-gold-dot">.</span></h2>
          </div>
        </div>
        <div className="landing-wrap landing-concern-list">{PARTNER_COATINGS.map((c) => (
          <article className="landing-concern" key={c.slug}>
            <h3><a href={`#${c.slug}`}><span>{c.brand}</span>{c.name}<ArrowDown aria-hidden="true" /></a></h3>
            <p>{c.line}</p>
          </article>
        ))}</div>
      </section>

      {/* Owner 2026-12-06: each coating opens full-screen (partners-scenes.ts); the numbers render final for no-JS and reduced motion. */}
      {PARTNER_COATINGS.map((c, i) => <section key={c.slug} id={c.slug} className="partners-coating" aria-labelledby={`partners-${c.slug}-title`}>
        <div className="partners-reveal">
          <div className="partners-reveal-photo"><Image src={media(c.reveal)} alt={c.revealAlt} width={1067} height={1600} sizes="(max-width: 767px) 100vw, 50vw" /></div>
          <div className="landing-wrap partners-reveal-copy">
            <p className="landing-eyebrow">{c.brand}</p>
            <h2 id={`partners-${c.slug}-title`}>{c.name}<span className="landing-gold-dot">.</span></h2>
            <dl className="partners-reveal-stats">{c.stats.map(([value, unit, label]) => <div key={label}><dt>{label}</dt><dd><span data-count={value}>{value}</span>{unit}</dd></div>)}</dl>
          </div>
        </div>
        <div className={`landing-section landing-wrap partners-product${i % 2 ? " landing-ground-muted" : ""}`}>
        <div className="partners-product-photo"><Image src={media(c.photo)} alt={c.photoAlt} width={1067} height={1600} sizes="(max-width: 900px) 100vw, 40vw" /></div>
        <div className="partners-product-copy">
          <p className="partners-product-lead">{c.line}</p>
          {c.background && <p className="partners-product-background">{c.background}</p>}
          <dl className="partners-specs">{c.specs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          {c.awards.length > 0 && <><h3 className="landing-eyebrow partners-awards-title">Awards</h3><ul className="partners-awards">{c.awards.map(([event, result]) => <li key={event + result}><Award aria-hidden="true" /><span><strong>{event}</strong><span>{result}</span></span></li>)}</ul></>}
          {c.certification && <p className="partners-cert"><BadgeCheck aria-hidden="true" /><span><strong>Certification.</strong> {c.certification}</span></p>}
          <a className="landing-text-link" href={COATING_SERVICE}>Applied in our graphene coating service<ArrowUpRight aria-hidden="true" /></a>
        </div>
        </div>
      </section>)}

      {/* Owner 2026-12-06: the same window in six shades; desktop crossfades them in place (partners-scenes.ts). */}
      <section id="tint" className="landing-section partners-tint" style={{ "--shades": NEXUS_FILMS.length } as CSSProperties} aria-labelledby="partners-tint-title">
        <div className="partners-tint-stage">
          <div className="landing-wrap landing-section-heading partners-tint-heading">
            <div>
              <Image className="partners-tint-logo" src={media("nexus-logo")} alt="Nexus Tint Philippines" width={190} height={77} />
              <h2 id="partners-tint-title">The window film we install<span className="landing-gold-dot">.</span></h2>
            </div>
            <div>
              <p className="landing-muted">Six Nexus shades, light to dark. Made by NEXFIL, with a 10-year warranty, as nexustint.ph states.</p>
              <a className="landing-text-link" href={TINT_SERVICE}>Applied in our window tint service<ArrowUpRight aria-hidden="true" /></a>
            </div>
          </div>
          <div className="landing-wrap partners-tint-frame">{NEXUS_FILMS.map((f) => (
            <figure key={f.slug} id={f.slug} className="partners-tint-shot" data-shade={f.slug}>
              <Image src={media(f.photo)} alt={f.alt} width={875} height={575} sizes="(min-width: 1024px) 1100px, (max-width: 767px) 100vw, 50vw" />
              <figcaption>
                <span className="partners-tint-name">{f.name}</span>
                {f.specs.length > 0 && <table className="partners-tint-specs">
                  <thead><tr><th scope="col">Shade</th><th scope="col">Light in</th><th scope="col">IR cut</th><th scope="col">UV cut</th><th scope="col">Heat cut</th></tr></thead>
                  <tbody>{f.specs.map((row) => <tr key={row[0]}>{row.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody>
                </table>}
              </figcaption>
            </figure>
          ))}</div>
          <div className="landing-wrap partners-tint-progress" aria-hidden="true">
            <ol className="partners-tint-names">{NEXUS_FILMS.map((f) => <li key={f.slug}>{f.name}</li>)}</ol>
            <span className="landing-stage-counter"><b data-tint-shot>01</b><span>/</span>{String(NEXUS_FILMS.length).padStart(2, "0")}</span>
          </div>
        </div>
      </section>

      <section id="process" className="landing-section landing-wrap landing-stage partners-steps" style={{ "--steps": STEPS.length } as CSSProperties} aria-labelledby="partners-process-title">
        <div className="landing-stage-viewport">
          <div className="landing-section-heading">
            <div><p className="landing-eyebrow">Our process</p><h2 id="partners-process-title">How we apply a coating</h2></div>
            <p className="landing-muted">{STEPS.length} steps, following the maker&apos;s data sheet.</p>
          </div>
          <div className="landing-stage-track"><ol className="landing-stage-names">{STEPS.map((step) => <li key={step.name} className="landing-step" data-step={step.name}>
            <div className="landing-step-photo"><Image src={media(step.photo)} alt={step.alt} width={1600} height={1200} sizes="(min-width: 1024px) 100vw, (max-width: 767px) 100vw, 63vw" /></div>
            <div className="landing-step-copy">
              <h3 className="landing-step-name">{step.name}</h3>
              <p className="landing-step-links">{step.text}</p>
            </div>
          </li>)}</ol></div>
          <div className="landing-stage-progress" aria-hidden="true">
            <span className="landing-stage-progress-line"><i /></span>
            <span className="landing-stage-counter"><b data-workshop-shot>01</b><span>/</span>{String(STEPS.length).padStart(2, "0")}</span>
          </div>
        </div>
      </section>

      <section id="gallery" className="landing-section landing-wrap landing-gallery" aria-labelledby="landing-gallery-title">
        <div className="landing-section-heading"><div><p className="landing-eyebrow">In the shop</p><h2 id="landing-gallery-title">What we use at the shop<span className="landing-gold-dot">.</span></h2></div><p className="landing-muted">The bottles, kits and prep sprays on our shelf, photographed at Zeus.</p></div>
        <div className="landing-gallery-grid">
          <figure><Image src={media("kit-box")} alt="Kenzo kit in its green box: base and top bottles, Strip spray and applicator block" width={1600} height={1067} sizes="(max-width: 767px) 100vw, 60vw" /><figcaption>The Kenzo kit <span>IGL Coatings</span></figcaption></figure>
          <figure><Image src={media("kenzo-trio")} alt="Kenzo base, Strip panel-prep spray and Kenzo top side by side" width={1600} height={1067} sizes="(max-width: 767px) 100vw, 40vw" /><figcaption>Base, prep and top <span>Kenzo system</span></figcaption></figure>
        </div>
        <ul className="partners-gallery">{GALLERY.map(([slug, alt]) => <li key={slug}><Image src={media(slug)} alt={alt} width={1600} height={1600} sizes="(max-width: 767px) 50vw, 25vw" /></li>)}</ul>
      </section>

      <section id="book-your-visit" className="landing-band" aria-labelledby="landing-band-title">
        <div className="landing-band-stage">
          <div className="landing-wrap landing-band-copy">
            <h2 id="landing-band-title" aria-label="Ready for a coating?">
              <span className="landing-band-line" aria-hidden="true"><span>Ready for</span></span>{" "}
              <span className="landing-band-line" aria-hidden="true"><span>a coating<span className="landing-gold-dot">?</span></span></span>
            </h2>
            <div id="landing-closing-cta" className="landing-band-actions">
              <a className="landing-pill landing-gold landing-kbtn" href={booking.href}><span className="landing-k-label"><span>{booking.label}</span></span><span className="landing-k-arrow"><ArrowUpRight aria-hidden="true" /></span></a>
              <a className="landing-text-link" href={COATING_SERVICE}>Graphene coating<ArrowUpRight aria-hidden="true" /></a>
            </div>
            <p className="landing-band-help landing-muted">Not sure which coating suits your vehicle? <a href={tel}>Call {brandConfig.displayPhone}</a></p>
          </div>
          <div className="landing-band-media">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={media("arcane-box")} alt="Arcane bottle lying on its box" width="1600" height="1066" loading="lazy" decoding="async" />
          </div>
        </div>
      </section>
    </main>
    <LandingFooter base={LANDING} />
    <LandingLifecycle />
  </div>;
}
