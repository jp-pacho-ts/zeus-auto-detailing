import { websiteText, type WebsiteCopy } from "@/lib/website-copy";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { LandingHeader } from "./landing-header";
import { LandingHeroAction } from "./landing-hero-action";
import { LandingFooter } from "./landing-footer";
import { LandingLifecycle } from "./landing-lifecycle";
import { SERVICES_HOME, categoryAnchor } from "./landing-pages";
import { pagePhoto } from "./landing-photos";
import { bookingAction } from "./landing-model";
import { SiteGallery } from "./site-gallery";
import { siteSpot, spotSrc, type SiteGalleryItem, type SiteSpotVersions } from "@/lib/site-media";
import "./landing.css";
import "./about-page.css";

const LANDING = "/preview/landing";
// Service facts come from the live catalog (names, films, thicknesses) and the Our work steps; each opens its section of /preview/services.
const SERVICES = (copy?: WebsiteCopy) => [
  { kind: "WASH", link: websiteText(copy, "about.what-we-do.wash"), title: websiteText(copy, "about.what-we-do.basic-signature-and-premium"), text: websiteText(copy, "about.what-we-do.a-hand-wash-a-vacuum-and") },
  { kind: "DETAILING", link: websiteText(copy, "about.what-we-do.detailing"), title: websiteText(copy, "about.what-we-do.inside-outside-and-under-the-hood"), text: websiteText(copy, "about.what-we-do.interior-exterior-engine-and-full-detailing") },
  { kind: "GRAPHENE", link: websiteText(copy, "about.what-we-do.graphene-coating"), title: websiteText(copy, "about.what-we-do.long-lasting-paint-protection"), text: websiteText(copy, "about.what-we-do.kenzo-and-arcane-by-igl-coatings") },
  { kind: "TINT", link: websiteText(copy, "about.what-we-do.window-tint"), title: websiteText(copy, "about.what-we-do.cooler-cabin-less-glare"), text: websiteText(copy, "about.what-we-do.korean-made-nexus-nano-ceramic-and") },
  { kind: "PPF", link: websiteText(copy, "about.what-we-do.paint-protection-film"), title: websiteText(copy, "about.what-we-do.a-clear-layer-over-the-paint"), text: websiteText(copy, "about.what-we-do.tpu-film-in-7-5-mil") },
  { kind: "REPAINT", link: websiteText(copy, "about.what-we-do.repaint"), title: websiteText(copy, "about.what-we-do.one-panel-or-the-whole-body"), text: websiteText(copy, "about.what-we-do.a-panel-repaint-for-a-single") },
] as const;

// Built from the /preview/landing sections (hero, About frame, concerns frame, gallery, closing band, footer) so the motion is the landing's;
// CEO 2026-12-06: laid out as a magazine feature (numbered sections, standfirst, drop cap, pull quote, contents list, figures).
// Copy: the owner's About text and tagline (2026-12-06), with details taken only from the catalog and the Our work page.
export function AboutPage({ copy, gallery, versions }: { copy?: WebsiteCopy; gallery?: readonly SiteGalleryItem[]; versions?: SiteSpotVersions } = {}) {
  const booking = bookingAction(copy);
  const tel = `tel:${brandConfig.contactPhone.replace(/\s/g, "")}`;
  const photo = (key: string, sizes: string, priority = false) => { const p = pagePhoto(key, versions); return <Image src={p.src} alt={p.alt} width={1600} height={1200} sizes={sizes} priority={priority} style={p.position ? { objectPosition: p.position } : undefined} />; };
  return <div className="landing" data-landing-preview>
    <a className="landing-skip" href="#landing-main">{websiteText(copy, "about.hero.skip-to-content")}</a>
    <div className="landing-preview-note">{websiteText(copy, "about.hero.website-preview")}</div>
    <div className="landing-progress" aria-hidden="true" />
    <LandingHeader copy={copy} logo={brandConfig.logoUrl} label={booking.label} href={booking.href} />
    <main id="landing-main">
      <section id="top" className="landing-hero" aria-labelledby="landing-hero-title">
        <div className="landing-hero-art">
          <div className="landing-hero-photo"><div className="landing-video-frame">{photo("about.hero", "100vw", true)}</div></div>
        </div>
        <div className="landing-wrap landing-hero-copy">
          <h1 id="landing-hero-title">
            <span className="landing-hero-line"><span>{websiteText(copy, "about.hero.about-zeus")}<span className="landing-gold-dot">.</span></span></span>{" "}
            <span className="landing-hero-line landing-hero-sub"><span>{websiteText(copy, "about.hero.good-paint-deserves-great-protection")}</span></span>
          </h1>
          <a className="landing-scroll-cue" href="#about" aria-label="Discover Zeus, the shop and its approach"><span>{websiteText(copy, "about.hero.discover-zeus")}</span><ArrowDown aria-hidden="true" /></a>
          <div className="landing-hero-bar">
            <div id="landing-hero-actions" className="landing-actions"><LandingHeroAction href={booking.href} label={booking.label} /><a className="landing-hero-manage" href={SERVICES_HOME}>{websiteText(copy, "about.hero.our-services")}<ArrowUpRight aria-hidden="true" /></a></div>
          </div>
        </div>
      </section>

      <section id="about" className="landing-about" aria-labelledby="landing-about-title" tabIndex={-1}>
        <div className="landing-about-frame">
          <div className="landing-about-photo">{photo("about.about", "100vw")}</div>
          <div className="landing-wrap landing-about-heading">
            <p className="landing-eyebrow"><span className="about-no">01</span>{websiteText(copy, "about.about.who-we-are")}</p>
            <h2 id="landing-about-title">{websiteText(copy, "about.about.every-vehicle-at-its-best")}<span className="landing-gold-dot">.</span></h2>
          </div>
        </div>
        {/* Paragraphs stay direct children of .landing-about-copy: the landing's text choreography fades them in. */}
        <div className="landing-wrap landing-about-copy about-editorial">
          <p className="landing-about-lead">{websiteText(copy, "about.about.at-zeus-auto-detailing-we-take")}</p>
          <p className="about-dropcap">{websiteText(copy, "about.about.we-offer-professional-detailing-and-paint")}</p>
          <p>{websiteText(copy, "about.about.we-take-our-time-with-the")}</p>
          <p className="about-quote"><span aria-hidden="true">&ldquo;</span>{websiteText(copy, "about.about.good-paint-deserves-great-protection")}<span aria-hidden="true">.&rdquo;</span></p>
          <Link className="landing-text-link" href="/preview/ourwork">{websiteText(copy, "about.about.see-how-we-work")}<ArrowUpRight aria-hidden="true" /></Link>
          <dl className="landing-about-facts">
            <div><dt>{websiteText(copy, "about.about.call-or-message")}</dt><dd><a href={tel}>{brandConfig.displayPhone}</a></dd></div>
            <div><dt>{websiteText(copy, "about.about.we-work-on")}</dt><dd>{websiteText(copy, "about.about.cars-motorcycles")}</dd></div>
            <div><dt>{websiteText(copy, "about.about.the-shop")}</dt><dd>{brandConfig.location}</dd></div>
          </dl>
        </div>
      </section>

      <section id="services" className="landing-concerns" aria-labelledby="landing-concerns-title">
        <div className="landing-concerns-frame">
          <div className="landing-concerns-photo">{photo("about.services", "100vw")}</div>
          <div className="landing-wrap landing-concerns-heading">
            <p className="landing-eyebrow"><span className="about-no">02</span>{websiteText(copy, "about.what-we-do.contents")}</p>
            <h2 id="landing-concerns-title">{websiteText(copy, "about.what-we-do.what-we-do")}<span className="landing-gold-dot">.</span></h2>
          </div>
        </div>
        <div className="landing-wrap"><ol className="about-contents">{SERVICES(copy).map((s, i) => {
          const key = `about.service-${s.kind.toLowerCase()}`;
          const src = spotSrc(key, versions);
          return <li key={s.kind}>
            {(siteSpot(key)?.fallback || (versions && Object.hasOwn(versions, key))) && <Image src={src} alt="" fill sizes="100vw" aria-hidden="true" />}
            <a href={`${SERVICES_HOME}#${categoryAnchor(s.kind)}`}>
              <span className="about-no" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
              <h3>{s.link}<span>{s.title}</span></h3>
              <p>{s.text}</p>
              <ArrowUpRight aria-hidden="true" />
            </a>
          </li>;
        })}</ol></div>
      </section>

      <section id="gallery" className="landing-section landing-wrap landing-gallery" aria-labelledby="landing-gallery-title">
        <div className="landing-section-heading"><div><p className="landing-eyebrow"><span className="about-no">03</span>{websiteText(copy, "about.gallery.inside-the-shop")}</p><h2 id="landing-gallery-title">{websiteText(copy, "about.gallery.photographed-at-zeus")}<span className="landing-gold-dot">.</span></h2></div><p className="landing-muted">{websiteText(copy, "about.gallery.our-own-team-at-work-in")}</p></div>
        <div className="landing-gallery-grid"><figure>{photo("about.gallery-1", "(max-width: 767px) 100vw, 60vw")}<figcaption>{websiteText(copy, "about.gallery.fig-01-beyond-the-shine") + " "}<span>{websiteText(copy, "about.gallery.coating-application")}</span></figcaption></figure><figure>{photo("about.gallery-2", "(max-width: 767px) 100vw, 40vw")}<figcaption>{websiteText(copy, "about.gallery.fig-02-the-finishing-touch") + " "}<span>{websiteText(copy, "about.gallery.wash")}</span></figcaption></figure></div>
        <SiteGallery items={gallery} fixed={[]} />
      </section>

      <section id="book-your-visit" className="landing-band" aria-labelledby="landing-band-title">
        <div className="landing-band-stage">
          <div className="landing-wrap landing-band-copy">
            <h2 id="landing-band-title" aria-label="Ready for a detail?">
              <span className="landing-band-line" aria-hidden="true"><span>{websiteText(copy, "about.book-your-visit.ready-for")}</span></span>{" "}
              <span className="landing-band-line" aria-hidden="true"><span>{websiteText(copy, "about.book-your-visit.a-detail")}<span className="landing-gold-dot">?</span></span></span>
            </h2>
            <div id="landing-closing-cta" className="landing-band-actions">
              <a className="landing-pill landing-gold landing-kbtn" href={booking.href}><span className="landing-k-label"><span>{booking.label}</span></span><span className="landing-k-arrow"><ArrowUpRight aria-hidden="true" /></span></a>
              <a className="landing-text-link" href="/book/manage">{websiteText(copy, "about.book-your-visit.manage-booking")}<ArrowUpRight aria-hidden="true" /></a>
            </div>
            <p className="landing-band-help landing-muted">{websiteText(copy, "about.book-your-visit.not-sure-what-your-car-or") + " "}<a href={tel}>{websiteText(copy, "about.book-your-visit.call") + " "}{brandConfig.displayPhone}</a></p>
          </div>
          <div className="landing-band-media">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pagePhoto("about.band", versions).src} alt="Detailer applying coating to a white pickup's hood with an applicator block" width="1600" height="1200" loading="lazy" decoding="async" />
          </div>
        </div>
      </section>
    </main>
    <LandingFooter copy={copy} base={LANDING} />
    <LandingLifecycle />
  </div>;
}
