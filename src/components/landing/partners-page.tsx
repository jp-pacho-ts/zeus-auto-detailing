import Image from "next/image";
import { ArrowDown, ArrowUpRight, Award, BadgeCheck } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { LandingHeader } from "./landing-header";
import { LandingHeroAction } from "./landing-hero-action";
import { LandingFooter } from "./landing-footer";
import { LandingLifecycle } from "./landing-lifecycle";
import { servicePage } from "./landing-pages";
import { bookingAction } from "./landing-model";
import "./landing.css";

const LANDING = "/preview/landing";
const COATING_SERVICE = servicePage("graphene-coating");
const media = (slug: string) => `/media/partners/${slug}.webp`;

// Copy from the owner's brief (2026-12-02). Eclipse has no supplied brief: only what its own label prints.
// Owner 2026-12-03: these are the products the team applies in its services; Zeus does not sell them.
export const PARTNER_COATINGS = [
  {
    slug: "kenzo", name: "Kenzo", brand: "IGL Coatings", photo: "kenzo-base", photoAlt: "Kenzo base bottle, graphene reinforced, by IGL Coatings",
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
  },
  {
    slug: "arcane", name: "Arcane", brand: "IGL Coatings", photo: "arcane", photoAlt: "Arcane Graphene bottle by IGL Coatings on its red box",
    line: "A single-layer graphene ceramic coating with international awards.",
    specs: [["Hardness", "9H"], ["Protection", "Up to 4 years"], ["Technology", "Graphene Infinite"], ["Application", "Single layer"], ["Resistance", "Water spots and chemicals"], ["Finish", "High gloss, water beads off"], ["Formula", "Low-carbon graphene"]],
    awards: [
      ["SEMA Show 2024", "New Product Global Media Award, chosen from more than 2,000 new products shown in Las Vegas"],
      ["Automechanika Dubai Awards 2025", "Highly Commended, Sustainable Product of the Year"],
    ],
    certification: null,
  },
  {
    slug: "eclipse", name: "Eclipse", brand: "Intergalactic Chemicals", photo: "eclipse", photoAlt: "Eclipse Graphene Coating bottle by Intergalactic Chemicals on its box",
    line: "A graphene coating. Its label states up to 7 years of protection.",
    specs: [["Type", "Graphene coating"], ["Protection", "Up to 7 years, as printed on the label"]],
    awards: [], certification: null,
  },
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

// Built from the /preview/landing sections (hero, About frame, concern list, gallery, closing band, footer) so both pages read as one site.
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
            <span className="landing-hero-line landing-hero-sub"><span>The graphene coatings we apply at Zeus</span></span>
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
            <h2 id="landing-about-title">Products we trust on your paint<span className="landing-gold-dot">.</span></h2>
          </div>
        </div>
        <div className="landing-wrap landing-about-copy">
          <p className="landing-about-lead">The coatings our team applies in our graphene coating service.</p>
          <p>We work with IGL Coatings and Intergalactic Chemicals. These are the products we use in the shop. We do not sell the products.</p>
          <p>Kenzo and Arcane have won international awards for innovation. Each coating below lists its specifications and awards.</p>
          <a className="landing-text-link" href={COATING_SERVICE}>Explore graphene coating<ArrowUpRight aria-hidden="true" /></a>
          <dl className="landing-about-facts">
            <div><dt>Brands</dt><dd>IGL Coatings · Intergalactic Chemicals</dd></div>
            <div><dt>Coatings</dt><dd>Kenzo · Arcane · Eclipse</dd></div>
            <div><dt>Used in</dt><dd><a href={COATING_SERVICE}>Graphene coating service</a></dd></div>
          </dl>
        </div>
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

      {PARTNER_COATINGS.map((c, i) => <section key={c.slug} id={c.slug} className={`landing-section landing-wrap partners-product${i % 2 ? " landing-ground-muted" : ""}`} aria-labelledby={`partners-${c.slug}-title`}>
        <div className="partners-product-photo"><Image src={media(c.photo)} alt={c.photoAlt} width={1067} height={1600} sizes="(max-width: 900px) 100vw, 40vw" /></div>
        <div className="partners-product-copy">
          <p className="landing-eyebrow">{c.brand}</p>
          <h2 id={`partners-${c.slug}-title`}>{c.name}<span className="landing-gold-dot">.</span></h2>
          <p className="partners-product-lead">{c.line}</p>
          <dl className="partners-specs">{c.specs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          {c.awards.length > 0 && <><h3 className="landing-eyebrow partners-awards-title">Awards</h3><ul className="partners-awards">{c.awards.map(([event, result]) => <li key={event + result}><Award aria-hidden="true" /><span><strong>{event}</strong><span>{result}</span></span></li>)}</ul></>}
          {c.certification && <p className="partners-cert"><BadgeCheck aria-hidden="true" /><span><strong>Certification.</strong> {c.certification}</span></p>}
          <a className="landing-text-link" href={COATING_SERVICE}>Applied in our graphene coating service<ArrowUpRight aria-hidden="true" /></a>
        </div>
      </section>)}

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
