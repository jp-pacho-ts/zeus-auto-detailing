import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { LandingHeader } from "./landing-header";
import { LandingHeroAction } from "./landing-hero-action";
import { LandingFooter } from "./landing-footer";
import { LandingLifecycle } from "./landing-lifecycle";
import { SERVICES_HOME, categoryAnchor } from "./landing-pages";
import { landingPhoto } from "./landing-photos";
import { bookingAction } from "./landing-model";
import "./landing.css";

const LANDING = "/preview/landing";
// Service facts come from the live catalog (names, films, thicknesses) and the Our work steps; each opens its section of /preview/services.
const SERVICES = [
  { kind: "WASH", link: "Wash", title: "Basic, Signature and Premium", text: "A hand wash, a vacuum and tire black. Signature adds a sanitize, and Premium finishes with wax." },
  { kind: "DETAILING", link: "Detailing", title: "Inside, outside and under the hood", text: "Interior, exterior, engine and full detailing, plus headlight restoration for lenses that have gone cloudy." },
  { kind: "GRAPHENE", link: "Graphene coating", title: "Long-lasting paint protection", text: "Kenzo and Arcane by IGL Coatings, and Eclipse by Intergalactic Chemicals, applied by hand. Kenzo is rated for up to 5 years." },
  { kind: "TINT", link: "Window tint", title: "Cooler cabin, less glare", text: "Korean-made Nexus nano ceramic and sputtered films in 5%, 10% or 30% shades, with 99% UV rejection." },
  { kind: "PPF", link: "Paint protection film", title: "A clear layer over the paint", text: "TPU film in 7.5 mil or 8.0 mil, for paint you want to keep looking new." },
  { kind: "REPAINT", link: "Repaint", title: "One panel or the whole body", text: "A panel repaint for a single damaged part, or a full washover repaint." },
] as const;

// Built from the /preview/landing sections (hero, About frame, concern list, gallery, closing band, footer) so both pages read as one site.
// Copy: the owner's About text and tagline (2026-12-06), with details taken only from the catalog and the Our work page.
export function AboutPage() {
  const booking = bookingAction();
  const tel = `tel:${brandConfig.contactPhone.replace(/\s/g, "")}`;
  const photo = (slug: string, sizes: string, priority = false) => { const p = landingPhoto(slug)!; return <Image src={p.src} alt={p.alt} width={1600} height={1200} sizes={sizes} priority={priority} style={p.position ? { objectPosition: p.position } : undefined} />; };
  return <div className="landing" data-landing-preview>
    <a className="landing-skip" href="#landing-main">Skip to content</a>
    <div className="landing-preview-note">Website preview</div>
    <div className="landing-progress" aria-hidden="true" />
    <LandingHeader logo={brandConfig.logoUrl} label={booking.label} href={booking.href} />
    <main id="landing-main">
      <section id="top" className="landing-hero" aria-labelledby="landing-hero-title">
        <div className="landing-hero-art">
          <div className="landing-hero-photo"><div className="landing-video-frame">{photo("full-detailing", "100vw", true)}</div></div>
        </div>
        <div className="landing-wrap landing-hero-copy">
          <h1 id="landing-hero-title">
            <span className="landing-hero-line"><span>About Zeus<span className="landing-gold-dot">.</span></span></span>{" "}
            <span className="landing-hero-line landing-hero-sub"><span>Good paint deserves great protection</span></span>
          </h1>
          <a className="landing-scroll-cue" href="#about" aria-label="Discover Zeus, the shop and its approach"><span>Discover Zeus</span><ArrowDown aria-hidden="true" /></a>
          <div className="landing-hero-bar">
            <div id="landing-hero-actions" className="landing-actions"><LandingHeroAction href={booking.href} label={booking.label} /><a className="landing-hero-manage" href={SERVICES_HOME}>Our services<ArrowUpRight aria-hidden="true" /></a></div>
          </div>
        </div>
      </section>

      <section id="about" className="landing-about" aria-labelledby="landing-about-title" tabIndex={-1}>
        <div className="landing-about-frame">
          <div className="landing-about-photo">{photo("exterior-detailing", "100vw")}</div>
          <div className="landing-wrap landing-about-heading">
            <p className="landing-eyebrow">About Zeus</p>
            <h2 id="landing-about-title">Every vehicle, at its best<span className="landing-gold-dot">.</span></h2>
          </div>
        </div>
        <div className="landing-wrap landing-about-copy">
          <p className="landing-about-lead">At Zeus Auto Detailing, we take pride in making every vehicle look its best.</p>
          <p>We offer professional detailing and paint protection that bring back the shine and help your car keep its finish. Quality work and attention to detail go into every job, whether it&apos;s a quick wash or a full graphene coating.</p>
          <p>Motorcycles get the same care. Bring in your bike for a wash, a detail or a coating, and choose the motorcycle size to see its prices.</p>
          <p>We take our time with the paint. Before we polish, we check it for scratches, swirl marks and older damage. Cars are washed by hand from the roof down and dried with microfiber towels. Machine polishing brings back the gloss, and a graphene coating goes on by hand, one panel at a time.</p>
          <p>Not sure what your vehicle needs? Tell us what you drive and how you use it, and we&apos;ll recommend a service.</p>
          <Link className="landing-text-link" href="/preview/ourwork">See how we work<ArrowUpRight aria-hidden="true" /></Link>
          <dl className="landing-about-facts">
            <div><dt>Call or message</dt><dd><a href={tel}>{brandConfig.displayPhone}</a></dd></div>
            <div><dt>We work on</dt><dd>Cars &amp; motorcycles</dd></div>
            <div><dt>The shop</dt><dd>{brandConfig.location}</dd></div>
          </dl>
        </div>
      </section>

      <section id="services" className="landing-concerns" aria-labelledby="landing-concerns-title">
        <div className="landing-concerns-frame">
          <div className="landing-concerns-photo">{photo("signature-wash", "100vw")}</div>
          <div className="landing-wrap landing-concerns-heading">
            <h2 id="landing-concerns-title">What we do<span className="landing-gold-dot">.</span></h2>
          </div>
        </div>
        <div className="landing-wrap landing-concern-list">{SERVICES.map((s) => (
          <article className="landing-concern" key={s.kind}>
            <h3><a href={`${SERVICES_HOME}#${categoryAnchor(s.kind)}`}><span>{s.link}</span>{s.title}<ArrowUpRight aria-hidden="true" /></a></h3>
            <p>{s.text}</p>
          </article>
        ))}</div>
      </section>

      <section id="gallery" className="landing-section landing-wrap landing-gallery" aria-labelledby="landing-gallery-title">
        <div className="landing-section-heading"><div><p className="landing-eyebrow">Inside the shop</p><h2 id="landing-gallery-title">Photographed at Zeus<span className="landing-gold-dot">.</span></h2></div><p className="landing-muted">Our own team at work in Tacloban City, from the first rinse to the final coat.</p></div>
        <div className="landing-gallery-grid"><figure>{photo("arcane-graphene", "(max-width: 767px) 100vw, 60vw")}<figcaption>Beyond the shine <span>Coating application</span></figcaption></figure><figure>{photo("basic-wash", "(max-width: 767px) 100vw, 40vw")}<figcaption>The finishing touch <span>Wash</span></figcaption></figure></div>
      </section>

      <section id="book-your-visit" className="landing-band" aria-labelledby="landing-band-title">
        <div className="landing-band-stage">
          <div className="landing-wrap landing-band-copy">
            <h2 id="landing-band-title" aria-label="Ready for a detail?">
              <span className="landing-band-line" aria-hidden="true"><span>Ready for</span></span>{" "}
              <span className="landing-band-line" aria-hidden="true"><span>a detail<span className="landing-gold-dot">?</span></span></span>
            </h2>
            <div id="landing-closing-cta" className="landing-band-actions">
              <a className="landing-pill landing-gold landing-kbtn" href={booking.href}><span className="landing-k-label"><span>{booking.label}</span></span><span className="landing-k-arrow"><ArrowUpRight aria-hidden="true" /></span></a>
              <a className="landing-text-link" href="/book/manage">Manage booking<ArrowUpRight aria-hidden="true" /></a>
            </div>
            <p className="landing-band-help landing-muted">Not sure what your car or motorcycle needs? <a href={tel}>Call {brandConfig.displayPhone}</a></p>
          </div>
          <div className="landing-band-media">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/landing/eclipse.webp" alt="Detailer applying coating to a white pickup's hood with an applicator block" width="1600" height="1200" loading="lazy" decoding="async" />
          </div>
        </div>
      </section>
    </main>
    <LandingFooter base={LANDING} />
    <LandingLifecycle />
  </div>;
}
