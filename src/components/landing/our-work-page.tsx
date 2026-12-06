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
const STEPS = [
  { key: "wash", name: "Wash", photo: "ourwork.step-wash", text: "Washed, then dried by hand with microfiber towels.", page: "wash", link: "Explore wash", work: [
    ["Pre-rinse", "Loose dirt and grit come off first, roof down, before a mitt touches the paint."],
    ["Hand wash", "Car shampoo, panel by panel from the top down."],
    ["Hand dry", "Microfiber towels, so no water spots dry on the paint."],
    ["Cabin and tires", "Seats, carpets and mats vacuumed; tires dressed with tire black."],
  ] },
  { key: "polish", name: "Polish", photo: "ourwork.step-polish", text: "Machine polishing and multi-stage paint correction bring back the gloss.", page: "detailing", link: "Explore detailing", work: [
    ["Vehicle Inspection", "Inspect paint condition, scratches, swirl marks, and existing defects."],
    ["Decontamination", "Apply iron remover, tar remover if needed, and clay bar treatment."],
    ["Paint Correction", "Machine polish to remove imperfections and enhance gloss."],
    ["Protection", "Wax or sealant on the corrected paint."],
  ] },
  { key: "prep", name: "Prep", photo: "ourwork.step-prep", text: "Before a coating, a panel-prep spray leaves the paint clean.", page: "graphene-coating", link: "Explore coatings", work: [
    ["Exterior Wash", "Pre-wash, foam wash, hand wash, and thoroughly rinse."],
    ["Decontamination", "Apply iron remover, tar remover if needed, and clay bar treatment."],
    ["Paint Correction", "Machine polish to remove imperfections and enhance gloss."],
    ["Panel Preparation", "Remove polishing oils and residue using approved panel prep."],
  ] },
  { key: "coat", name: "Coat", photo: "ourwork.step-coat", text: "The graphene coating goes on by hand, one panel at a time.", page: "graphene-coating", link: "Explore coatings", work: [
    ["Graphene Coating Application", "Apply evenly using an applicator with overlapping horizontal and vertical passes."],
    ["Leveling and Buffing", "Observe the correct flash time, wipe off excess coating, and check for high spots."],
    ["Final Inspection", "Inspect all panels under detailing lights."],
    ["Curing", "Keep the vehicle indoors and dry according to the manufacturer's curing instructions."],
  ] },
] as const;

// Each step is a name and one line, the owner's format. Graphene steps are the owner's own process (2026-12-04), word for word;
// wash tiers and graphene inclusions are the catalog's (prisma/catalog/manifest.json); the rest is standard practice the owner approved.
const list = (steps: [string, string][]) => <ol>{steps.map(([name, text]) => <li key={name}><strong>{name}</strong>{text}</li>)}</ol>;
const more = (page: string, label: string) => <p><a href={servicePage(page)}>{label}</a></p>;
const SERVICE_STEPS = [
  { question: "Wash: Basic, Signature and Premium", answer: <>{list([
    ["Pre-rinse", "Rinse off loose dirt and grit, roof first, before anything touches the paint."],
    ["Hand wash", "Wash with car shampoo from the top down."],
    ["Drying", "Dry by hand with microfiber towels."],
    ["Vacuum", "Vacuum the seats, carpets and mats."],
    ["Tire dressing", "Dress the tires with tire black."],
  ])}<p>Signature Wash adds a cabin sanitize. Premium Wash adds a coat of wax.</p>{more("wash", "Explore wash")}</> },
  { question: "Interior Detailing", answer: <>{list([
    ["Vehicle Inspection", "Check the cabin for stains, spills and worn surfaces."],
    ["Dry Vacuum", "Take out the mats and loose items, then vacuum everywhere, including the seat rails and gaps."],
    ["Surface Cleaning", "Clean the dashboard, console, door panels and air vents."],
    ["Seats and Carpets", "Shampoo with a brush, then lift out the dirt and moisture."],
    ["Glass", "Clean the inside of the windows."],
    ["Final Touch", "A last vacuum and a dressing on the plastics."],
  ])}{more("detailing", "Explore detailing")}</> },
  { question: "Exterior Detailing", answer: <>{list([
    ["Vehicle Inspection", "Inspect paint condition, scratches, swirl marks, and existing defects."],
    ["Exterior Wash", "Pre-wash, foam wash, hand wash, and thoroughly rinse."],
    ["Decontamination", "Apply iron remover, tar remover if needed, and clay bar treatment."],
    ["Paint Correction", "Machine polish to remove imperfections and enhance gloss."],
    ["Protection", "Protect the paint with wax or sealant."],
    ["Final Details", "Dress the tires and trim, and clean the glass."],
  ])}{more("detailing", "Explore detailing")}</> },
  { question: "Engine Detailing", answer: <>{list([
    ["Cool Down and Cover", "Let the engine cool and cover the electrical parts."],
    ["Degreasing", "Apply a degreaser and work it in with brushes."],
    ["Rinse", "Rinse at low pressure."],
    ["Dry and Dress", "Dry the bay, then dress the hoses and plastics."],
  ])}{more("detailing", "Explore detailing")}</> },
  { question: "Full Detailing", answer: <><p>Interior Detailing and Exterior Detailing together, so the car is done inside and out.</p>{more("detailing", "Explore detailing")}</> },
  { question: "Headlight Restoration", answer: <>{list([
    ["Preparation", "Clean the lens and tape off the paint around it."],
    ["Wet Sanding", "Sand with finer and finer grits to remove the yellowing."],
    ["Polishing", "Polish the lens until it is clear."],
    ["UV Protection", "Seal it with a UV-protective coating."],
  ])}{more("detailing", "Explore detailing")}</> },
  { question: "Graphene coating: Eclipse, Arcane and Kenzo", answer: <>{list([
    ["Vehicle Inspection", "Inspect paint condition, scratches, swirl marks, and existing defects."],
    ["Exterior Wash", "Pre-wash, foam wash, hand wash, and thoroughly rinse."],
    ["Decontamination", "Apply iron remover, tar remover if needed, and clay bar treatment."],
    ["Paint Correction", "Machine polish to remove imperfections and enhance gloss."],
    ["Panel Preparation", "Remove polishing oils and residue using approved panel prep."],
    ["Graphene Coating Application", "Apply evenly using an applicator with overlapping horizontal and vertical passes."],
    ["Leveling and Buffing", "Observe the correct flash time, wipe off excess coating, and check for high spots."],
    ["Final Inspection", "Inspect all panels under detailing lights."],
    ["Curing", "Keep the vehicle indoors and dry according to the manufacturer's curing instructions."],
  ])}<p>Every package includes 5 stages of graphene-reinforced coating, acid rain removal, a paint enhancement polish and basic interior cleaning.</p>{more("graphene-coating", "Explore coatings")}</> },
];

// What a customer gets: each line is something the website already does.
const PROMISES = [
  { link: "Prices", title: "A price before you book", text: "Choose your vehicle size and see the price of each service.", href: `${LANDING}#services` },
  { link: "Time", title: "A time you can plan around", text: "Every service shows how long it takes.", href: `${LANDING}#services` },
  { link: "Your booking", title: "A booking you can change", text: "Change your booking online with the details from your booking.", href: "/book/manage" },
] as const;

export function OurWorkPage({ gallery = [] }: { gallery?: readonly SiteGalleryItem[] } = {}) {
  const booking = bookingAction();
  const tel = `tel:${brandConfig.contactPhone.replace(/\s/g, "")}`;
  const photo = (key: string, sizes: string, priority = false) => { const p = pagePhoto(key); return <Image src={p.src} alt={p.alt} width={1600} height={1200} sizes={sizes} priority={priority} style={p.position ? { objectPosition: p.position } : undefined} />; };
  return <div className="landing" data-landing-preview>
    <a className="landing-skip" href="#landing-main">Skip to content</a>
    <div className="landing-preview-note">Website preview</div>
    <div className="landing-progress" aria-hidden="true" />
    <LandingHeader logo={brandConfig.logoUrl} label={booking.label} href={booking.href} />
    <main id="landing-main">
      <section id="top" className="landing-hero" aria-labelledby="landing-hero-title">
        <div className="landing-hero-art">
          <div className="landing-hero-photo"><div className="landing-video-frame">{photo("ourwork.hero", "100vw", true)}</div></div>
        </div>
        <div className="landing-wrap landing-hero-copy">
          <h1 id="landing-hero-title">
            <span className="landing-hero-line"><span>Our work<span className="landing-gold-dot">.</span></span></span>{" "}
            <span className="landing-hero-line landing-hero-sub"><span>How we care for your car or motorcycle</span></span>
          </h1>
          <a className="landing-scroll-cue" href="#work" aria-label="See how we work on your vehicle"><span>See how we work</span><ArrowDown aria-hidden="true" /></a>
          <div className="landing-hero-bar">
            <div id="landing-hero-actions" className="landing-actions"><LandingHeroAction href={booking.href} label={booking.label} /><a className="landing-hero-manage" href={`${LANDING}#care`}>Our services<ArrowUpRight aria-hidden="true" /></a></div>
          </div>
        </div>
      </section>

      <section id="work" className="landing-section landing-wrap landing-stage ourwork-stage" aria-labelledby="landing-work-title" tabIndex={-1}>
        <div className="landing-stage-viewport">
          <div className="landing-section-heading">
            <div><p className="landing-eyebrow">Inside the shop</p><h2 id="landing-work-title">How we work on your vehicle</h2></div>
            <p className="landing-muted">Photographed at Zeus, {brandConfig.location}.</p>
          </div>
          <div className="landing-stage-track">
            <div className="landing-stage-names">{STEPS.map((step) => <article key={step.key} className="landing-step" data-step={step.key}>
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
            <span className="landing-stage-counter"><b data-workshop-shot>01</b><span>/</span>{String(STEPS.length).padStart(2, "0")}</span>
          </div>
        </div>
      </section>

      <LandingFaq id="steps" title="Step by step, service by service" items={SERVICE_STEPS} />

      <section id="promise" className="landing-concerns" aria-labelledby="landing-concerns-title">
        <div className="landing-concerns-frame">
          <div className="landing-concerns-photo">{photo("ourwork.promise", "100vw")}</div>
          <div className="landing-wrap landing-concerns-heading">
            <h2 id="landing-concerns-title">What you get from us<span className="landing-gold-dot">.</span></h2>
          </div>
        </div>
        <div className="landing-wrap landing-concern-list">{PROMISES.map((p) => (
          <article className="landing-concern" key={p.link}>
            <h3><a href={p.href}><span>{p.link}</span>{p.title}<ArrowUpRight aria-hidden="true" /></a></h3>
            <p>{p.text}</p>
          </article>
        ))}</div>
      </section>

      {gallery.length > 0 && (
        <section id="gallery" className="landing-section landing-wrap landing-gallery" aria-labelledby="landing-gallery-title">
          <div className="landing-section-heading"><div><p className="landing-eyebrow">Recent work</p><h2 id="landing-gallery-title">Finished at Zeus<span className="landing-gold-dot">.</span></h2></div></div>
          <SiteGallery items={gallery} fixed={[]} />
        </section>
      )}

      <section id="feedback" className="landing-section landing-wrap landing-gallery" aria-labelledby="landing-feedback-title">
        <div className="landing-section-heading"><div><p className="landing-eyebrow">Our customers</p><h2 id="landing-feedback-title">What customers say<span className="landing-gold-dot">.</span></h2></div><p className="landing-muted">See our latest finished cars on <a href={brandConfig.facebookPageUrl}>Facebook</a> and <a href={brandConfig.instagram}>Instagram</a>.</p></div>
        <div className="landing-gallery-slots"><p>Customer feedback <span>Customer feedback will appear here.</span></p></div>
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
            <p className="landing-band-help landing-muted">Questions before you book? <a href={tel}>Call {brandConfig.displayPhone}</a></p>
          </div>
          <div className="landing-band-media">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pagePhoto("ourwork.band").src} alt="Gloved detailer wiping coating across a white pickup's hood" width="1600" height="1200" loading="lazy" decoding="async" />
          </div>
        </div>
      </section>
    </main>
    <LandingFooter base={LANDING} />
    <LandingLifecycle />
  </div>;
}
