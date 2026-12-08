import { websiteText, type WebsiteCopy } from "@/lib/website-copy";
import Image from "next/image";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { LandingHeader } from "./landing-header";
import { LandingHeroAction } from "./landing-hero-action";
import { LandingFooter } from "./landing-footer";
import { LandingFaq } from "./landing-faq";
import { LandingLifecycle } from "./landing-lifecycle";
import { servicePage } from "./landing-pages";
import { pagePhoto } from "./landing-photos";
import { bookingAction } from "./landing-model";
import { SiteGallery } from "./site-gallery";
import type { SiteGalleryItem } from "@/lib/site-media";
import "./landing.css";

const LANDING = "/preview/landing";

// Built from the /preview/landing sections (hero, workshop stage, concern list, gallery slot, closing band, footer) so both pages read as one site.
// No shop story, stats or reviews are invented.
// Each slide names the work its photo stands for, four steps each (LE 2026-12-06: "more in depth, the specific work").
// Prep and Coat use the owner's graphene process word for word; Wash and Polish reuse the steps approved 2026-12-04.
const STEPS = (copy?: WebsiteCopy) => [
  { key: "wash", name: websiteText(copy, "ourwork.how-we-work.wash"), photo: "ourwork.step-wash", text: websiteText(copy, "ourwork.how-we-work.washed-then-dried-by-hand-with"), page: "wash", link: websiteText(copy, "ourwork.how-we-work.explore-wash"), work: [
    [websiteText(copy, "ourwork.how-we-work.pre-rinse"), websiteText(copy, "ourwork.how-we-work.loose-dirt-and-grit-come-off")],
    [websiteText(copy, "ourwork.how-we-work.hand-wash"), websiteText(copy, "ourwork.how-we-work.car-shampoo-panel-by-panel-from")],
    [websiteText(copy, "ourwork.how-we-work.hand-dry"), websiteText(copy, "ourwork.how-we-work.microfiber-towels-so-no-water-spots")],
    [websiteText(copy, "ourwork.how-we-work.cabin-and-tires"), websiteText(copy, "ourwork.how-we-work.seats-carpets-and-mats-vacuumed-tires")],
  ] },
  { key: "polish", name: websiteText(copy, "ourwork.how-we-work.polish"), photo: "ourwork.step-polish", text: websiteText(copy, "ourwork.how-we-work.machine-polishing-and-multi-stage-paint"), page: "detailing", link: websiteText(copy, "ourwork.how-we-work.explore-detailing"), work: [
    [websiteText(copy, "ourwork.how-we-work.vehicle-inspection"), websiteText(copy, "ourwork.how-we-work.inspect-paint-condition-scratches-swirl-marks")],
    [websiteText(copy, "ourwork.how-we-work.decontamination"), websiteText(copy, "ourwork.how-we-work.apply-iron-remover-tar-remover-if")],
    [websiteText(copy, "ourwork.how-we-work.paint-correction"), websiteText(copy, "ourwork.how-we-work.machine-polish-to-remove-imperfections-and")],
    [websiteText(copy, "ourwork.how-we-work.protection"), websiteText(copy, "ourwork.how-we-work.wax-or-sealant-on-the-corrected")],
  ] },
  { key: "prep", name: websiteText(copy, "ourwork.how-we-work.prep"), photo: "ourwork.step-prep", text: websiteText(copy, "ourwork.how-we-work.before-a-coating-a-panel-prep"), page: "graphene-coating", link: websiteText(copy, "ourwork.how-we-work.explore-coatings"), work: [
    [websiteText(copy, "ourwork.how-we-work.exterior-wash"), websiteText(copy, "ourwork.how-we-work.pre-wash-foam-wash-hand-wash")],
    [websiteText(copy, "ourwork.how-we-work.decontamination-2"), websiteText(copy, "ourwork.how-we-work.apply-iron-remover-tar-remover-if-2")],
    [websiteText(copy, "ourwork.how-we-work.paint-correction-2"), websiteText(copy, "ourwork.how-we-work.machine-polish-to-remove-imperfections-and-2")],
    [websiteText(copy, "ourwork.how-we-work.panel-preparation"), websiteText(copy, "ourwork.how-we-work.remove-polishing-oils-and-residue-using")],
  ] },
  { key: "coat", name: websiteText(copy, "ourwork.how-we-work.coat"), photo: "ourwork.step-coat", text: websiteText(copy, "ourwork.how-we-work.the-graphene-coating-goes-on-by"), page: "graphene-coating", link: websiteText(copy, "ourwork.how-we-work.explore-coatings-2"), work: [
    [websiteText(copy, "ourwork.how-we-work.graphene-coating-application"), websiteText(copy, "ourwork.how-we-work.apply-evenly-using-an-applicator-with")],
    [websiteText(copy, "ourwork.how-we-work.leveling-and-buffing"), websiteText(copy, "ourwork.how-we-work.observe-the-correct-flash-time-wipe")],
    [websiteText(copy, "ourwork.how-we-work.final-inspection"), websiteText(copy, "ourwork.how-we-work.inspect-all-panels-under-detailing-lights")],
    [websiteText(copy, "ourwork.how-we-work.curing"), websiteText(copy, "ourwork.how-we-work.keep-the-vehicle-indoors-and-dry")],
  ] },
] as const;

// Each step is a name and one line, the owner's format. Graphene steps are the owner's own process (2026-12-04), word for word;
// wash tiers and graphene inclusions are the catalog's (prisma/catalog/manifest.json); the rest is standard practice the owner approved.
const list = (steps: [string, string][]) => <ol>{steps.map(([name, text]) => <li key={name}><strong>{name}</strong>{text}</li>)}</ol>;
const more = (page: string, label: string) => <p><a href={servicePage(page)}>{label}</a></p>;
const SERVICE_STEPS = (copy?: WebsiteCopy) => [
  { question: websiteText(copy, "ourwork.service-walkthroughs.wash-basic-signature-and-premium"), answer: <>{list([
    [websiteText(copy, "ourwork.service-walkthroughs.pre-rinse"), websiteText(copy, "ourwork.service-walkthroughs.rinse-off-loose-dirt-and-grit")],
    [websiteText(copy, "ourwork.service-walkthroughs.hand-wash"), websiteText(copy, "ourwork.service-walkthroughs.wash-with-car-shampoo-from-the")],
    [websiteText(copy, "ourwork.service-walkthroughs.drying"), websiteText(copy, "ourwork.service-walkthroughs.dry-by-hand-with-microfiber-towels")],
    [websiteText(copy, "ourwork.service-walkthroughs.vacuum"), websiteText(copy, "ourwork.service-walkthroughs.vacuum-the-seats-carpets-and-mats")],
    [websiteText(copy, "ourwork.service-walkthroughs.tire-dressing"), websiteText(copy, "ourwork.service-walkthroughs.dress-the-tires-with-tire-black")],
  ])}<p>{websiteText(copy, "ourwork.service-walkthroughs.signature-wash-adds-a-cabin-sanitize")}</p>{more("wash", "Explore wash")}</> },
  { question: websiteText(copy, "ourwork.service-walkthroughs.interior-detailing"), answer: <>{list([
    [websiteText(copy, "ourwork.service-walkthroughs.vehicle-inspection"), websiteText(copy, "ourwork.service-walkthroughs.check-the-cabin-for-stains-spills")],
    [websiteText(copy, "ourwork.service-walkthroughs.dry-vacuum"), websiteText(copy, "ourwork.service-walkthroughs.take-out-the-mats-and-loose")],
    [websiteText(copy, "ourwork.service-walkthroughs.surface-cleaning"), websiteText(copy, "ourwork.service-walkthroughs.clean-the-dashboard-console-door-panels")],
    [websiteText(copy, "ourwork.service-walkthroughs.seats-and-carpets"), websiteText(copy, "ourwork.service-walkthroughs.shampoo-with-a-brush-then-lift")],
    [websiteText(copy, "ourwork.service-walkthroughs.glass"), websiteText(copy, "ourwork.service-walkthroughs.clean-the-inside-of-the-windows")],
    [websiteText(copy, "ourwork.service-walkthroughs.final-touch"), websiteText(copy, "ourwork.service-walkthroughs.a-last-vacuum-and-a-dressing")],
  ])}{more("detailing", "Explore detailing")}</> },
  { question: websiteText(copy, "ourwork.service-walkthroughs.exterior-detailing"), answer: <>{list([
    [websiteText(copy, "ourwork.service-walkthroughs.vehicle-inspection-2"), websiteText(copy, "ourwork.service-walkthroughs.inspect-paint-condition-scratches-swirl-marks")],
    [websiteText(copy, "ourwork.service-walkthroughs.exterior-wash"), websiteText(copy, "ourwork.service-walkthroughs.pre-wash-foam-wash-hand-wash")],
    [websiteText(copy, "ourwork.service-walkthroughs.decontamination"), websiteText(copy, "ourwork.service-walkthroughs.apply-iron-remover-tar-remover-if")],
    [websiteText(copy, "ourwork.service-walkthroughs.paint-correction"), websiteText(copy, "ourwork.service-walkthroughs.machine-polish-to-remove-imperfections-and")],
    [websiteText(copy, "ourwork.service-walkthroughs.protection"), websiteText(copy, "ourwork.service-walkthroughs.protect-the-paint-with-wax-or")],
    [websiteText(copy, "ourwork.service-walkthroughs.final-details"), websiteText(copy, "ourwork.service-walkthroughs.dress-the-tires-and-trim-and")],
  ])}{more("detailing", "Explore detailing")}</> },
  { question: websiteText(copy, "ourwork.service-walkthroughs.engine-detailing"), answer: <>{list([
    [websiteText(copy, "ourwork.service-walkthroughs.cool-down-and-cover"), websiteText(copy, "ourwork.service-walkthroughs.let-the-engine-cool-and-cover")],
    [websiteText(copy, "ourwork.service-walkthroughs.degreasing"), websiteText(copy, "ourwork.service-walkthroughs.apply-a-degreaser-and-work-it")],
    [websiteText(copy, "ourwork.service-walkthroughs.rinse"), websiteText(copy, "ourwork.service-walkthroughs.rinse-at-low-pressure")],
    [websiteText(copy, "ourwork.service-walkthroughs.dry-and-dress"), websiteText(copy, "ourwork.service-walkthroughs.dry-the-bay-then-dress-the")],
  ])}{more("detailing", "Explore detailing")}</> },
  { question: websiteText(copy, "ourwork.service-walkthroughs.full-detailing"), answer: <><p>{websiteText(copy, "ourwork.service-walkthroughs.interior-detailing-and-exterior-detailing-together")}</p>{more("detailing", "Explore detailing")}</> },
  { question: websiteText(copy, "ourwork.service-walkthroughs.headlight-restoration"), answer: <>{list([
    [websiteText(copy, "ourwork.service-walkthroughs.preparation"), websiteText(copy, "ourwork.service-walkthroughs.clean-the-lens-and-tape-off")],
    [websiteText(copy, "ourwork.service-walkthroughs.wet-sanding"), websiteText(copy, "ourwork.service-walkthroughs.sand-with-finer-and-finer-grits")],
    [websiteText(copy, "ourwork.service-walkthroughs.polishing"), websiteText(copy, "ourwork.service-walkthroughs.polish-the-lens-until-it-is")],
    [websiteText(copy, "ourwork.service-walkthroughs.uv-protection"), websiteText(copy, "ourwork.service-walkthroughs.seal-it-with-a-uv-protective")],
  ])}{more("detailing", "Explore detailing")}</> },
  { question: websiteText(copy, "ourwork.service-walkthroughs.graphene-coating-eclipse-arcane-and-kenzo"), answer: <>{list([
    [websiteText(copy, "ourwork.service-walkthroughs.vehicle-inspection-3"), websiteText(copy, "ourwork.service-walkthroughs.inspect-paint-condition-scratches-swirl-marks-2")],
    [websiteText(copy, "ourwork.service-walkthroughs.exterior-wash-2"), websiteText(copy, "ourwork.service-walkthroughs.pre-wash-foam-wash-hand-wash-2")],
    [websiteText(copy, "ourwork.service-walkthroughs.decontamination-2"), websiteText(copy, "ourwork.service-walkthroughs.apply-iron-remover-tar-remover-if-2")],
    [websiteText(copy, "ourwork.service-walkthroughs.paint-correction-2"), websiteText(copy, "ourwork.service-walkthroughs.machine-polish-to-remove-imperfections-and-2")],
    [websiteText(copy, "ourwork.service-walkthroughs.panel-preparation"), websiteText(copy, "ourwork.service-walkthroughs.remove-polishing-oils-and-residue-using")],
    [websiteText(copy, "ourwork.service-walkthroughs.graphene-coating-application"), websiteText(copy, "ourwork.service-walkthroughs.apply-evenly-using-an-applicator-with")],
    [websiteText(copy, "ourwork.service-walkthroughs.leveling-and-buffing"), websiteText(copy, "ourwork.service-walkthroughs.observe-the-correct-flash-time-wipe")],
    [websiteText(copy, "ourwork.service-walkthroughs.final-inspection"), websiteText(copy, "ourwork.service-walkthroughs.inspect-all-panels-under-detailing-lights")],
    [websiteText(copy, "ourwork.service-walkthroughs.curing"), websiteText(copy, "ourwork.service-walkthroughs.keep-the-vehicle-indoors-and-dry")],
  ])}<p>{websiteText(copy, "ourwork.service-walkthroughs.every-package-includes-5-stages-of")}</p>{more("graphene-coating", "Explore coatings")}</> },
];

// What a customer gets: each line is something the website already does.
const PROMISES = (copy?: WebsiteCopy) => [
  { link: websiteText(copy, "ourwork.promise.prices"), title: websiteText(copy, "ourwork.promise.a-price-before-you-book"), text: websiteText(copy, "ourwork.promise.choose-your-vehicle-size-and-see"), href: `${LANDING}#services` },
  { link: websiteText(copy, "ourwork.promise.time"), title: websiteText(copy, "ourwork.promise.a-time-you-can-plan-around"), text: websiteText(copy, "ourwork.promise.every-service-shows-how-long-it"), href: `${LANDING}#services` },
  { link: websiteText(copy, "ourwork.promise.your-booking"), title: websiteText(copy, "ourwork.promise.a-booking-you-can-change"), text: websiteText(copy, "ourwork.promise.change-your-booking-online-with-the"), href: "/book/manage" },
] as const;

export function OurWorkPage({ copy, gallery = [] }: { copy?: WebsiteCopy; gallery?: readonly SiteGalleryItem[] } = {}) {
  const booking = bookingAction(copy);
  const tel = `tel:${brandConfig.contactPhone.replace(/\s/g, "")}`;
  const photo = (key: string, sizes: string, priority = false) => { const p = pagePhoto(key); return <Image src={p.src} alt={p.alt} width={1600} height={1200} sizes={sizes} priority={priority} style={p.position ? { objectPosition: p.position } : undefined} />; };
  return <div className="landing" data-landing-preview>
    <a className="landing-skip" href="#landing-main">{websiteText(copy, "ourwork.hero.skip-to-content")}</a>
    <div className="landing-preview-note">{websiteText(copy, "ourwork.hero.website-preview")}</div>
    <div className="landing-progress" aria-hidden="true" />
    <LandingHeader copy={copy} logo={brandConfig.logoUrl} label={booking.label} href={booking.href} />
    <main id="landing-main">
      <section id="top" className="landing-hero" aria-labelledby="landing-hero-title">
        <div className="landing-hero-art">
          <div className="landing-hero-photo"><div className="landing-video-frame">{photo("ourwork.hero", "100vw", true)}</div></div>
        </div>
        <div className="landing-wrap landing-hero-copy">
          <h1 id="landing-hero-title">
            <span className="landing-hero-line"><span>{websiteText(copy, "ourwork.hero.our-work")}<span className="landing-gold-dot">.</span></span></span>{" "}
            <span className="landing-hero-line landing-hero-sub"><span>{websiteText(copy, "ourwork.hero.how-we-care-for-your-car")}</span></span>
          </h1>
          <a className="landing-scroll-cue" href="#work" aria-label="See how we work on your vehicle"><span>{websiteText(copy, "ourwork.hero.see-how-we-work")}</span><ArrowDown aria-hidden="true" /></a>
          <div className="landing-hero-bar">
            <div id="landing-hero-actions" className="landing-actions"><LandingHeroAction href={booking.href} label={booking.label} /><a className="landing-hero-manage" href={`${LANDING}#care`}>{websiteText(copy, "ourwork.hero.our-services")}<ArrowUpRight aria-hidden="true" /></a></div>
          </div>
        </div>
      </section>

      <section id="work" className="landing-section landing-wrap landing-stage ourwork-stage" aria-labelledby="landing-work-title" tabIndex={-1}>
        <div className="landing-stage-viewport">
          <div className="landing-section-heading">
            <div><p className="landing-eyebrow">{websiteText(copy, "ourwork.workshop.inside-the-shop")}</p><h2 id="landing-work-title">{websiteText(copy, "ourwork.workshop.how-we-work-on-your-vehicle")}</h2></div>
            <p className="landing-muted">{websiteText(copy, "ourwork.workshop.photographed-at-zeus") + " "}{brandConfig.location}.</p>
          </div>
          <div className="landing-stage-track">
            <div className="landing-stage-names">{STEPS(copy).map((step) => <article key={step.key} className="landing-step" data-step={step.key}>
              <div className="landing-step-photo">{photo(step.photo, "(min-width: 1024px) 100vw, (max-width: 767px) 100vw, 63vw")}</div>
              <div className="landing-step-copy">
                <h3 className="landing-step-name">{step.name}</h3>
                <div className="landing-step-links"><p>{step.text}</p><ol className="ourwork-step-work">{step.work.map(([name, line]) => <li key={name}><strong>{name}</strong>{line}</li>)}</ol></div>
                <a className="landing-step-prices" href={servicePage(step.page)}>{step.link}<ArrowUpRight aria-hidden="true" /></a>
              </div>
            </article>)}</div>
          </div>
          <div className="landing-stage-progress" aria-hidden="true">
            <span className="landing-stage-progress-line"><i /></span>
            <span className="landing-stage-counter"><b data-workshop-shot>01</b><span>/</span>{String(STEPS(copy).length).padStart(2, "0")}</span>
          </div>
        </div>
      </section>

      <LandingFaq copy={copy} id="steps" title={websiteText(copy, "ourwork.hero.step-by-step-service-by-service")} items={SERVICE_STEPS(copy)} />

      <section id="promise" className="landing-concerns" aria-labelledby="landing-concerns-title">
        <div className="landing-concerns-frame">
          <div className="landing-concerns-photo">{photo("ourwork.promise", "100vw")}</div>
          <div className="landing-wrap landing-concerns-heading">
            <h2 id="landing-concerns-title">{websiteText(copy, "ourwork.promise.what-you-get-from-us")}<span className="landing-gold-dot">.</span></h2>
          </div>
        </div>
        <div className="landing-wrap landing-concern-list">{PROMISES(copy).map((p) => (
          <article className="landing-concern" key={p.link}>
            <h3><a href={p.href}><span>{p.link}</span>{p.title}<ArrowUpRight aria-hidden="true" /></a></h3>
            <p>{p.text}</p>
          </article>
        ))}</div>
      </section>

      {gallery.length > 0 && (
        <section id="gallery" className="landing-section landing-wrap landing-gallery" aria-labelledby="landing-gallery-title">
          <div className="landing-section-heading"><div><p className="landing-eyebrow">{websiteText(copy, "ourwork.gallery.recent-work")}</p><h2 id="landing-gallery-title">{websiteText(copy, "ourwork.gallery.finished-at-zeus")}<span className="landing-gold-dot">.</span></h2></div></div>
          <SiteGallery items={gallery} fixed={[]} />
        </section>
      )}

      <section id="feedback" className="landing-section landing-wrap landing-gallery" aria-labelledby="landing-feedback-title">
        <div className="landing-section-heading"><div><p className="landing-eyebrow">{websiteText(copy, "ourwork.feedback.our-customers")}</p><h2 id="landing-feedback-title">{websiteText(copy, "ourwork.feedback.what-customers-say")}<span className="landing-gold-dot">.</span></h2></div><p className="landing-muted">{websiteText(copy, "ourwork.feedback.see-our-latest-finished-cars-on") + " "}<a href={brandConfig.facebookPageUrl}>{websiteText(copy, "ourwork.feedback.facebook")}</a>{" " + websiteText(copy, "ourwork.feedback.and") + " "}<a href={brandConfig.instagram}>{websiteText(copy, "ourwork.feedback.instagram")}</a>.</p></div>
        <div className="landing-gallery-slots"><p>{websiteText(copy, "ourwork.feedback.customer-feedback") + " "}<span>{websiteText(copy, "ourwork.feedback.customer-feedback-will-appear-here")}</span></p></div>
      </section>

      <section id="book-your-visit" className="landing-band" aria-labelledby="landing-band-title">
        <div className="landing-band-stage">
          <div className="landing-wrap landing-band-copy">
            <h2 id="landing-band-title" aria-label="Ready for a detail?">
              <span className="landing-band-line" aria-hidden="true"><span>{websiteText(copy, "ourwork.book-your-visit.ready-for")}</span></span>{" "}
              <span className="landing-band-line" aria-hidden="true"><span>{websiteText(copy, "ourwork.book-your-visit.a-detail")}<span className="landing-gold-dot">?</span></span></span>
            </h2>
            <div id="landing-closing-cta" className="landing-band-actions">
              <a className="landing-pill landing-gold landing-kbtn" href={booking.href}><span className="landing-k-label"><span>{booking.label}</span></span><span className="landing-k-arrow"><ArrowUpRight aria-hidden="true" /></span></a>
              <a className="landing-text-link" href="/book/manage">{websiteText(copy, "ourwork.book-your-visit.manage-booking")}<ArrowUpRight aria-hidden="true" /></a>
            </div>
            <p className="landing-band-help landing-muted">{websiteText(copy, "ourwork.book-your-visit.questions-before-you-book") + " "}<a href={tel}>{websiteText(copy, "ourwork.book-your-visit.call") + " "}{brandConfig.displayPhone}</a></p>
          </div>
          <div className="landing-band-media">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pagePhoto("ourwork.band").src} alt="Gloved detailer wiping coating across a white pickup's hood" width="1600" height="1200" loading="lazy" decoding="async" />
          </div>
        </div>
      </section>
    </main>
    <LandingFooter copy={copy} base={LANDING} />
    <LandingLifecycle />
  </div>;
}
