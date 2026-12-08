import { websiteText, type WebsiteCopy } from "@/lib/website-copy";
import Image from "next/image";
import { ArrowDown, ArrowUpRight, MessageCircle, Phone } from "lucide-react";
import type { SiteReview } from "@/lib/site-reviews";
import type { SiteSpotVersions } from "@/lib/site-media";
import { brandConfig } from "@/config/brand";
import type { BookingCatalog } from "@/types/catalog-contracts";
import type { LandingStatus } from "@/server/landing/status";
import { LandingHeader } from "./landing-header";
import { LandingHeroAction } from "./landing-hero-action";
import { LandingReviews } from "./landing-reviews";
import { LandingVideo } from "./landing-video";
import { LandingScrollFloat } from "./landing-scroll-float";
import { LandingLifecycle } from "./landing-lifecycle";
import { CoatingsBleed, LandingServices, type DisplayCatalog } from "./landing-services";
import { LandingFaq } from "./landing-faq";
import { LandingVisitMap } from "./landing-visit-map";
import { LandingFeatured } from "./landing-featured";
import { LandingCare } from "./landing-care";
import { LandingFooter } from "./landing-footer";
import { categoryHref } from "./landing-pages";
import { pagePhoto } from "./landing-photos";
import { bookingAction } from "./landing-model";
import { LandingIntro } from "./landing-intro";
import { HOME_INTRO_PREPAINT, HOME_INTRO_PREPAINT_ID } from "@/components/home/home-intro-prepaint";
import "./landing.css";

// Each care category uses its own approved work photo; these are alternatives, not a fixed process.
const STAGES = (copy?: WebsiteCopy) => [
  { category: "WASH", name: websiteText(copy, "landing.workshop.wash"), photo: "landing.work-wash" },
  { category: "DETAILING", name: websiteText(copy, "landing.workshop.detailing"), photo: "landing.work-detailing" },
  { category: "GRAPHENE", name: websiteText(copy, "landing.workshop.graphene"), photo: "landing.work-graphene" },
] as const;

// Contact and pricing facts come from brandConfig and the current catalog.
export function LandingPage({ copy, catalog, status, versions, reviews }: { copy?: WebsiteCopy; catalog: BookingCatalog | null; status: LandingStatus; versions?: SiteSpotVersions; reviews?: readonly SiteReview[] }) {
  const phone = brandConfig.contactPhone.replace(/\s/g, "");
  const tel = `tel:${phone}`;
  const booking = bookingAction(copy);
  // Explicit public display projection; release identifiers never cross into the client component props.
  const display: DisplayCatalog | null = catalog ? { vehicleCategories: catalog.vehicleCategories, services: catalog.services.map((service) => ({ ...service, productName: null, hardness: null, warrantyMonths: null })), addOnCompatibility: catalog.addOnCompatibility } : null;
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(brandConfig.mapCoordinates)}`;
  const pausedLine = websiteText(copy, "landing.faq.booking-paused");
  const unknownLine = <>{websiteText(copy, "landing.hero.we-could-not-check-online-booking") + " "}<a href={tel}>{websiteText(copy, "landing.hero.call-the-shop")}</a></>;
  const photo = (key: string, sizes: string) => { const p = pagePhoto(key, versions); return <Image src={p.src} alt={p.alt} width={1600} height={1200} sizes={sizes} style={p.position ? { objectPosition: p.position } : undefined} />; };
  // FAQ 1 to 8 (strategy 9.2): an item ships only when its answer is a fact the page holds.
  const multiDayCoating = !!display?.services.some((s) => s.category === "GRAPHENE" && s.offers.some((o) => o.duration.kind === "MULTI_DAY"));
  const motorcycles = !!display?.vehicleCategories.some((s) => s.code === "MOTOR");
  const faq = [
    { question: websiteText(copy, "landing.frequently-asked-questions.how-much-will-it-cost-for"), answer: <p>{websiteText(copy, "landing.hero.prices-depend-on-your-vehicle-size") + " "}<a href="#services">{websiteText(copy, "landing.hero.services-and-prices")}</a>{websiteText(copy, "landing.hero.or") + " "}<a href="#estimate">{websiteText(copy, "landing.hero.get-an-estimate")}</a>.</p> },
    { question: websiteText(copy, "landing.frequently-asked-questions.how-long-does-a-service-take"), answer: <p>{websiteText(copy, "landing.hero.each-service-shows-its-time-on")}{multiDayCoating && " " + websiteText(copy, "landing.faq.multi-day-note")}</p> },
    { question: websiteText(copy, "landing.frequently-asked-questions.can-i-book-online"), answer: <p>{status === "OPEN" ? <>{websiteText(copy, "landing.hero.yes-choose-your-services-and-a") + " "}<a href={booking.href}>{websiteText(copy, "landing.hero.book-an-appointment")}</a>.</> : status === "PAUSED" ? pausedLine : unknownLine}</p> },
    { question: websiteText(copy, "landing.frequently-asked-questions.can-i-change-my-booking"), answer: <p>{websiteText(copy, "landing.hero.yes-use") + " "}<a href="/book/manage">{websiteText(copy, "landing.hero.manage-booking")}</a>{" " + websiteText(copy, "landing.hero.with-the-details-from-your-booking")}</p> },
    ...(motorcycles ? [{ question: websiteText(copy, "landing.frequently-asked-questions.do-you-work-on-motorcycles"), answer: <p>{websiteText(copy, "landing.hero.yes-choose-a-motorcycle-size-to")}</p> }] : []),
    { question: websiteText(copy, "landing.frequently-asked-questions.what-are-your-opening-hours"), answer: <p><a href={tel}>{websiteText(copy, "landing.hero.call") + " "}{brandConfig.displayPhone}{" " + websiteText(copy, "landing.hero.to-confirm-hours")}</a></p> },
    { question: websiteText(copy, "landing.frequently-asked-questions.where-is-the-shop"), answer: <p>{brandConfig.address}{websiteText(copy, "landing.hero.landmark") + " "}{brandConfig.landmark}. <a href={directions} target="_blank" rel="noreferrer" aria-label="Get directions, opens Google Maps">{websiteText(copy, "landing.hero.get-directions")}</a></p> },
    { question: websiteText(copy, "landing.frequently-asked-questions.what-does-a-graphene-package-include"), answer: <p>{websiteText(copy, "landing.hero.open-what-s-included-on-each") + " "}<a href="#coatings">{websiteText(copy, "landing.hero.coatings-and-films")}</a>.</p> },
  ];
  return <div className="landing" data-landing-preview>
    {/* Before first paint: a fresh, motion-allowed tab shows the intro curtain instead of the page. */}
    <script id={HOME_INTRO_PREPAINT_ID} dangerouslySetInnerHTML={{ __html: HOME_INTRO_PREPAINT }} />
    <LandingIntro>
    <a className="landing-skip" href="#landing-main">{websiteText(copy, "landing.hero.skip-to-content")}</a>
    <div className="landing-preview-note">{websiteText(copy, "landing.hero.website-preview")}</div>
    <div className="landing-progress" aria-hidden="true" />
    <LandingHeader copy={copy} logo={brandConfig.logoUrl} label={booking.label} href={booking.href} />
    <main id="landing-main">
      <section id="top" className="landing-hero" aria-labelledby="landing-hero-title">
        <div className="landing-hero-art">
          <div className="landing-hero-photo"><LandingVideo /></div>
        </div>
        <div className="landing-wrap landing-hero-copy">
          {/* LE 2026-11-20: a short premium hook, with the plain service line kept inside the h1 for clarity and search. */}
          <h1 id="landing-hero-title">
            <span className="landing-hero-line"><span>{websiteText(copy, "landing.hero.beyond-clean")}<span className="landing-gold-dot">.</span></span></span>{" "}
            <span className="landing-hero-line landing-hero-sub"><span>{websiteText(copy, "landing.hero.premium-car-motorcycle-detailing-in-tacloban")}</span></span>
          </h1>
          <a className="landing-scroll-cue" href="#about" aria-label="Discover Zeus, the shop and its approach"><span>{websiteText(copy, "landing.hero.discover-zeus")}</span><ArrowDown aria-hidden="true" /></a>
          <div className="landing-hero-bar">
            <div id="landing-hero-actions" className="landing-actions"><LandingHeroAction href={booking.href} label={booking.label} /><a className="landing-hero-manage" href="/book/manage">{websiteText(copy, "landing.hero.manage-booking-2")}<ArrowUpRight aria-hidden="true" /></a></div>
          </div>
        </div>
      </section>
      {display && <LandingFeatured copy={copy} services={display.services} sizes={display.vehicleCategories} />}
      <section id="about" className="landing-about" aria-labelledby="landing-about-title" tabIndex={-1}>
        <div className="landing-about-frame">
          <div className="landing-about-photo">{photo("landing.about", "100vw")}</div>
          <div className="landing-wrap landing-about-heading">
            <p className="landing-eyebrow">{websiteText(copy, "landing.about.about-zeus")}</p>
            <h2 id="landing-about-title">{websiteText(copy, "landing.about.professional-care-for-your-vehicle")}<span className="landing-gold-dot">.</span></h2>
          </div>
        </div>
        <div className="landing-wrap landing-about-copy">
          <p className="landing-about-lead">{websiteText(copy, "landing.about.car-and-motorcycle-detailing-in-tacloban")}</p>
          <p>{websiteText(copy, "landing.about.we-handle-everything-from-routine-washes")}</p>
          <p>{websiteText(copy, "landing.about.tell-us-what-you-drive-and")}</p>
          <a className="landing-text-link" href={brandConfig.facebookMessengerUrl}>{websiteText(copy, "landing.about.ask-us-about-detailing")}<ArrowUpRight aria-hidden="true" /></a>
          {/* LE 2026-11-20: shop facts as spec lines (Porsche-style), only what brandConfig states. No hours: the
              page asks visitors to confirm them (Visit, FAQ). */}
          <dl className="landing-about-facts">
            <div><dt>{websiteText(copy, "landing.about.call-or-message")}</dt><dd><a href={tel}>{brandConfig.displayPhone}</a></dd></div>
            <div><dt>{websiteText(copy, "landing.about.we-work-on")}</dt><dd>{websiteText(copy, "landing.about.cars-motorcycles")}</dd></div>
            <div><dt>{websiteText(copy, "landing.about.the-shop")}</dt><dd>{brandConfig.location}</dd></div>
          </dl>
        </div>
      </section>
      <section id="concerns" className="landing-concerns" aria-labelledby="landing-concerns-title">
        <div className="landing-concerns-frame">
          <div className="landing-concerns-photo">{photo("landing.concerns", "100vw")}</div>
          <div className="landing-wrap landing-concerns-heading">
            <h2 id="landing-concerns-title">{websiteText(copy, "landing.concerns.everyday-use-leaves-its-mark")}<span className="landing-gold-dot">.</span></h2>
          </div>
        </div>
        <div className="landing-wrap landing-concern-list">{[
          { title: websiteText(copy, "landing.concerns.road-grime-and-buildup-title"), text: websiteText(copy, "landing.concerns.road-grime-and-buildup-text"), href: "WASH", link: websiteText(copy, "landing.concerns.road-grime-and-buildup-link") },
          { title: websiteText(copy, "landing.concerns.a-cabin-due-for-a-deep-title"), text: websiteText(copy, "landing.concerns.a-cabin-due-for-a-deep-text"), href: "DETAILING", link: websiteText(copy, "landing.concerns.a-cabin-due-for-a-deep-link") },
          { title: websiteText(copy, "landing.concerns.paint-worth-protecting-title"), text: websiteText(copy, "landing.concerns.paint-worth-protecting-text"), href: "GRAPHENE", link: websiteText(copy, "landing.concerns.paint-worth-protecting-link") },
        ].map((item) => (
          <article className="landing-concern" key={item.href}>
            <h3><a href={display ? `#services-${item.href}` : "#services"}>
              <span>{item.link}</span>{item.title}<ArrowUpRight aria-hidden="true" />
            </a></h3>
            <p>{item.text}</p>
          </article>
        ))}</div>
      </section>
      <section id="care" className="landing-section landing-wrap landing-care" aria-labelledby="landing-care-title">
        <div className="landing-section-heading">
          <div><p className="landing-eyebrow">{websiteText(copy, "landing.our-services.our-services")}</p><LandingScrollFloat id="landing-care-title" text={websiteText(copy, "landing.our-services.choose-your-service")} /></div>
          <p className="landing-muted landing-care-lede">{websiteText(copy, "landing.our-services.from-a-routine-wash-to-lasting")}</p>
        </div>
        <LandingCare items={[
          // Each card opens its category on /preview/services.
          { title: websiteText(copy, "landing.our-services.wash-title"), text: websiteText(copy, "landing.our-services.wash-text"), page: "wash" as const, image: "landing.care-wash", cta: websiteText(copy, "landing.our-services.wash-cta") },
          { title: websiteText(copy, "landing.our-services.detailing-title"), text: websiteText(copy, "landing.our-services.detailing-text"), page: "detailing" as const, image: "landing.care-detailing", cta: websiteText(copy, "landing.our-services.detailing-cta") },
          { title: websiteText(copy, "landing.our-services.graphene-coating-title"), text: websiteText(copy, "landing.our-services.graphene-coating-text"), page: "graphene-coating" as const, image: "landing.care-graphene", cta: websiteText(copy, "landing.our-services.graphene-coating-cta") },
        ].map((service) => ({ ...service, href: categoryHref(service.page), photo: photo(service.image, "(max-width: 900px) 100vw, 62vw") }))} />
      </section>
      <section id="work" className="landing-section landing-wrap landing-stage" aria-labelledby="landing-work-title">
        <div className="landing-stage-viewport">
          <div className="landing-section-heading">
            <div><p className="landing-eyebrow">{websiteText(copy, "landing.workshop.inside-the-shop")}</p><h2 id="landing-work-title">{websiteText(copy, "landing.workshop.what-we-do-in-the-shop")}</h2></div>
            <p className="landing-muted">{websiteText(copy, "landing.workshop.from-the-first-wash-to-the")}</p>
          </div>
          <div className="landing-stage-track">
            <div className="landing-stage-names">{STAGES(copy).map((stage) => {
              const names = display?.services.filter((service) => service.category === stage.category && service.type === "BASE") ?? [];
              return <article key={stage.category} className="landing-step" data-step={stage.category}>
                <div className="landing-step-photo">{photo(stage.photo, "(min-width: 1024px) 100vw, (max-width: 767px) 100vw, 63vw")}</div>
                <div className="landing-step-copy">
                  <h3 className="landing-step-name">{stage.name}</h3>
                  {names.length > 0 && <ul className="landing-step-links">{names.map((service) => <li key={service.id}><a href={`#service-${service.slug}`}>{service.name}</a></li>)}</ul>}
                  <a className="landing-step-prices" href={display ? `#services-${stage.category}` : "#services"}>{websiteText(copy, "landing.workshop.see") + " "}{stage.name.toLowerCase()}{" " + websiteText(copy, "landing.workshop.prices")}<ArrowUpRight aria-hidden="true" /></a>
                </div>
              </article>;
            })}</div>
          </div>
          <div className="landing-stage-progress" aria-hidden="true">
            <span className="landing-stage-progress-line"><i /></span>
            <span className="landing-stage-counter"><b data-workshop-shot>01</b><span>/</span>{String(STAGES(copy).length).padStart(2, "0")}</span>
          </div>
        </div>
      </section>
      <LandingReviews copy={copy} reviews={reviews} versions={versions} />
      {display ? <LandingServices copy={copy} catalog={display} phone={phone} messenger={brandConfig.facebookMessengerUrl} status={status} /> : <>
        <section id="services" className="landing-price-preview" aria-labelledby="landing-price-preview-title">
          <div className="landing-price-preview-photo">{photo("landing.prices", "(max-width: 767px) 100vw, 66vw")}</div>
          <div className="landing-wrap landing-price-preview-copy">
            <h2 id="landing-price-preview-title">{websiteText(copy, "landing.services-and-prices.services-and-prices")}<span className="landing-gold-dot">.</span></h2>
            <div id="estimate" className="landing-price-preview-estimate">
              <p className="landing-price-preview-status">{websiteText(copy, "landing.services-and-prices.prices-are-unavailable-right-now")}</p>
              <p>{websiteText(copy, "landing.services-and-prices.tell-us-what-you-drive-and")}</p>
              <div className="landing-price-preview-actions">
                <a className="landing-pill landing-gold landing-kbtn" href={brandConfig.facebookMessengerUrl}><span className="landing-k-label"><span>{websiteText(copy, "landing.services-and-prices.message-for-an-estimate")}</span></span><span className="landing-k-arrow"><ArrowUpRight aria-hidden="true" /></span></a>
                <a className="landing-text-link" href={tel}><Phone aria-hidden="true" />{websiteText(copy, "landing.services-and-prices.call") + " "}{brandConfig.displayPhone}</a>
              </div>
            </div>
          </div>
        </section>
        <section id="coatings" className="landing-coatings landing-coatings-solo"><CoatingsBleed copy={copy} messenger={brandConfig.facebookMessengerUrl} /></section>
      </>}
      <section id="gallery" className="landing-section landing-wrap landing-gallery" aria-labelledby="landing-gallery-title">
        <div className="landing-section-heading"><div><p className="landing-eyebrow">{websiteText(copy, "landing.gallery.a-closer-look")}</p><h2 id="landing-gallery-title">{websiteText(copy, "landing.gallery.the-details-tell-the-story")}<span className="landing-gold-dot">.</span></h2></div><p className="landing-muted">{websiteText(copy, "landing.gallery.a-glimpse-of-our-process-from")}</p></div>
        <div className="landing-gallery-grid"><figure>{photo("landing.gallery-1", "(max-width: 767px) 100vw, 60vw")}<figcaption>{websiteText(copy, "landing.gallery.the-finishing-touch") + " "}<span>{websiteText(copy, "landing.gallery.signature-wash")}</span></figcaption></figure><figure>{photo("landing.gallery-2", "(max-width: 767px) 100vw, 40vw")}<figcaption>{websiteText(copy, "landing.gallery.beyond-the-shine") + " "}<span>{websiteText(copy, "landing.gallery.coating-application")}</span></figcaption></figure></div><div className="landing-gallery-slots"><p>{websiteText(copy, "landing.gallery.finished-results-gallery") + " "}<span>{websiteText(copy, "landing.gallery.gallery-photos-will-appear-here")}</span></p></div>
      </section>
      <LandingFaq copy={copy} items={faq} />
      <section id="visit" className="landing-section landing-wrap landing-ground-muted landing-visit" aria-labelledby="landing-visit-title">
        <div className="landing-visit-info">
          <h2 id="landing-visit-title">{websiteText(copy, "landing.visit-the-shop.visit-the-shop")}<span className="landing-gold-dot" aria-hidden="true">.</span></h2>
          {/* LE 2026-11-20: brochure-style spec sheet (label, value) instead of loose lines. */}
          <dl className="landing-visit-spec">
            <div><dt>{websiteText(copy, "landing.visit-the-shop.address")}</dt><dd><address className="landing-visit-address">
              <strong>{brandConfig.location}</strong>
              <span>{brandConfig.landmark}</span>
            </address></dd></div>
            <div><dt>{websiteText(copy, "landing.visit-the-shop.hours")}</dt><dd>{websiteText(copy, "landing.visit-the-shop.call-or-message-to-confirm-shop")}</dd></div>
            <div><dt>{websiteText(copy, "landing.visit-the-shop.contact")}</dt><dd className="landing-visit-contact">
              <a className="landing-text-link" href={tel}><Phone aria-hidden="true" />{brandConfig.displayPhone}</a>
              <a className="landing-text-link" href={brandConfig.facebookMessengerUrl}><MessageCircle aria-hidden="true" />{websiteText(copy, "landing.visit-the-shop.messenger")}</a>
            </dd></div>
          </dl>
          <a className="landing-kbtn landing-k-outline landing-visit-directions" href={directions} target="_blank" rel="noreferrer" aria-label="Get directions, opens Google Maps">
            <span className="landing-k-label"><span>{websiteText(copy, "landing.visit-the-shop.get-directions")}</span></span><span className="landing-k-arrow"><ArrowUpRight aria-hidden="true" /></span>
          </a>
        </div>
        <div className="landing-visit-map">
          <LandingVisitMap />
        </div>
      </section>
      <section id="book-your-visit" className="landing-band" aria-labelledby="landing-band-title">
        <div className="landing-band-stage">
          <div className="landing-wrap landing-band-copy">
            <h2 id="landing-band-title" aria-label="Ready for a detail?">
              <span className="landing-band-line" aria-hidden="true"><span>{websiteText(copy, "landing.book-your-visit.ready-for")}</span></span>{" "}
              <span className="landing-band-line" aria-hidden="true"><span>{websiteText(copy, "landing.book-your-visit.a-detail")}<span className="landing-gold-dot">?</span></span></span>
            </h2>
            <div id="landing-closing-cta" className="landing-band-actions">
              <a className="landing-pill landing-gold landing-kbtn" href={booking.href}><span className="landing-k-label"><span>{booking.label}</span></span><span className="landing-k-arrow"><ArrowUpRight aria-hidden="true" /></span></a>
              <a className="landing-text-link" href="/book/manage">{websiteText(copy, "landing.book-your-visit.manage-booking")}<ArrowUpRight aria-hidden="true" /></a>
            </div>
            <p className="landing-band-help landing-muted">{websiteText(copy, "landing.book-your-visit.questions-before-you-book") + " "}<a href={tel}>{websiteText(copy, "landing.book-your-visit.call") + " "}{brandConfig.displayPhone}</a></p>
          </div>
          <div className="landing-band-media">
            {/* Keep the approved workshop image available in the static page. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pagePhoto("landing.band").src} alt="Detailer machine-polishing the hood of a white pickup" width="1600" height="1200" loading="lazy" decoding="async" />
          </div>
        </div>
      </section>
    </main>
    <LandingFooter copy={copy} showReviews={reviews?.length !== 0} />
    <LandingLifecycle />
    </LandingIntro>
  </div>;
}
