import { websiteText, type WebsiteCopy } from "@/lib/website-copy";
import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Phone } from "lucide-react";
import { brandConfig } from "@/config/brand";
import type { BookingCatalog, CatalogServiceKind, ServicePackage } from "@/types/catalog-contracts";
import type { LandingStatus } from "@/server/landing/status";
import { LandingHeader } from "./landing-header";
import { LandingFooter } from "./landing-footer";
import { LandingHeroAction } from "./landing-hero-action";
import { ServicePagesMotion } from "./landing-service-motion";
import { LandingCard } from "./landing-card";
import { PriceTag } from "./landing-price-tag";
import { CATEGORY_LABEL, SERVICES_HOME, categoryAnchor, servicePage } from "./landing-pages";
import type { SiteSpotVersions } from "@/lib/site-media";
import { landingPhoto, pagePhoto, servicePhoto, type LandingPhoto } from "./landing-photos";
import { bookingAction, servicePrice, serviceArrow } from "./landing-model";
import "./landing.css";
import "./landing-service-pages.css";

// The service pages: /preview/services lists every service by category, /preview/services/<slug> shows one service with its
// admin photos (cover and gallery), long description, prices per vehicle size and what is included. They are built
// from the landing's own blocks (poster hero, About, gallery, cards) so type and motion match /preview/landing.
export { SERVICES_HOME, categoryAnchor };
export const serviceHref = servicePage;
const CATEGORY_ORDER: CatalogServiceKind[] = ["WASH", "DETAILING", "GRAPHENE", "TINT", "PPF", "REPAINT"];
// A category's backdrop when a service has no photo of its own (the landing's approved work photos).
const CATEGORY_PHOTO: Record<CatalogServiceKind, string> = { WASH: "signature-wash", DETAILING: "exterior-detailing", GRAPHENE: "arcane-graphene", TINT: "full-detailing", PPF: "full-detailing", REPAINT: "exterior-detailing" };
const phone = () => brandConfig.contactPhone.replace(/\s/g, "");

// The admin's time line when set (20261208020000); otherwise over every vehicle size: "About 45 min", "About 45–90 min" or "Multi-day".
export function durationRange(service: Pick<ServicePackage, "offers"> & Partial<Pick<ServicePackage, "durationLabel">>): string | null {
  if (service.durationLabel) return service.durationLabel;
  const offered = service.offers.filter((o) => o.state === "OFFERED");
  if (offered.some((o) => o.duration.kind === "MULTI_DAY")) return "Multi-day";
  const minutes = offered.flatMap((o) => o.duration.kind === "TIMED" ? [o.duration.minutes] : []);
  if (!minutes.length) return null;
  const low = Math.min(...minutes), high = Math.max(...minutes);
  return low === high ? `About ${low} min` : `About ${low}–${high} min`;
}

// Blank lines split the admin's long description into paragraphs (single line breaks stay, white-space: pre-line).
export const paragraphs = (text: string | null) => (text ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

const photoImage = (photo: LandingPhoto, sizes: string, priority = false) =>
  <Image src={photo.src} alt="" width={1600} height={1200} sizes={sizes} priority={priority} style={photo.position ? { objectPosition: photo.position } : undefined} />;

function Shell({ copy, children }: { copy?: WebsiteCopy; children: ReactNode }) {
  const booking = bookingAction(copy);
  return <div className="landing lsp" data-landing-preview="">
    <a className="landing-skip" href="#landing-main">Skip to content</a>
    <div className="landing-progress" aria-hidden="true" />
    <LandingHeader copy={copy} logo={brandConfig.logoUrl} label={booking.label} href={booking.href} />
    <main id="landing-main">{children}</main>
    <LandingFooter copy={copy} base="/preview/landing" />
    <ServicePagesMotion />
  </div>;
}

// The landing's poster hero: photo behind, the title and its tracked service line bottom-left, booking in the bar
// under it and a scroll cue bottom-right.
// The title's words are separate spans so the cinematic hero (landing-service-motion) can spread them apart.
function Hero({ copy, photo, title, line, crumbs, facts, book, cue }: {
  copy?: WebsiteCopy;
  photo?: LandingPhoto; title: string; line: string; crumbs?: ReactNode; facts?: ReactNode; book: { href: string; label: string }; cue: { href: string; label: string };
}) {
  const words = title.split(/\s+/).filter(Boolean);
  return <section id="top" className="landing-hero lsp-hero" aria-labelledby="lsp-title">
    <div className="lsp-hero-pin">
      {photo && <div className="landing-hero-art"><div className="landing-hero-photo"><div className={photo.contain ? "landing-video-frame lsp-frame-contain" : "landing-video-frame"}>{photoImage(photo, "100vw", true)}</div></div></div>}
      <div className="landing-wrap landing-hero-copy">
        {crumbs}
        <h1 id="lsp-title">
          <span className="landing-hero-line"><span>{words.map((word, i) => <span key={i} className="lsp-word">{word}{i === words.length - 1 && <span className="landing-gold-dot">.</span>}{i < words.length - 1 && " "}</span>)}</span></span>{" "}
          <span className="landing-hero-line landing-hero-sub"><span>{line}</span></span>
        </h1>
        <a className="landing-scroll-cue" href={cue.href}><span>{cue.label}</span><ArrowDown aria-hidden="true" /></a>
        <div className="landing-hero-bar">
          {facts && <div className="lsp-hero-facts">{facts}</div>}
          <div id="landing-hero-actions" className="landing-actions">
            <LandingHeroAction href={book.href} label={book.label} />
            <a className="landing-hero-manage" href={brandConfig.facebookMessengerUrl}>{websiteText(copy, "services.hero.message-us")}<ArrowUpRight aria-hidden="true" /></a>
          </div>
        </div>
      </div>
    </div>
  </section>;
}

// The landing's workshop stage, one shot per included item: on desktop it pins and cuts from shot to shot
// (mountCareScene); elsewhere it is a numbered list.
function Steps({ copy, service, photos }: { copy?: WebsiteCopy; service: ServicePackage; photos: LandingPhoto[] }) {
  const steps = service.inclusions;
  const count = String(steps.length).padStart(2, "0");
  return <section id="process" className="landing-section landing-wrap landing-stage lsp-steps" style={{ "--steps": steps.length } as CSSProperties} aria-labelledby="lsp-steps-title">
    <div className="landing-stage-viewport">
      <div className="landing-section-heading">
        <div><p className="landing-eyebrow">{websiteText(copy, "services.process.what-s-included")}</p><h2 id="lsp-steps-title">{websiteText(copy, "services.process.how-we-do-it")}<span className="landing-gold-dot">.</span></h2></div>
        <p className="landing-muted">{steps.length}{" " + websiteText(copy, "services.process.steps-in-every") + " "}{service.name}.</p>
      </div>
      <div className="landing-stage-track"><ol className="landing-stage-names">{steps.map((step, i) => {
        const photo = photos[i % photos.length];
        return <li key={step} className="landing-step">
          {photo && <div className="landing-step-photo" aria-hidden="true">{photoImage(photo, "100vw")}</div>}
          {/* The number sits inside the title: the scene cuts each title in and out, so nothing else may stay on screen. */}
          <div className="landing-step-copy"><h3 className="landing-step-name"><span className="lsp-step-index" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>{step}</h3></div>
        </li>;
      })}</ol></div>
      <div className="landing-stage-progress" aria-hidden="true">
        <span className="landing-stage-progress-line"><i /></span>
        <span className="landing-stage-counter"><b data-workshop-shot>01</b><span>/</span>{count}</span>
      </div>
    </div>
  </section>;
}

function Unavailable({ copy }: { copy?: WebsiteCopy }) {
  return <section className="landing-section landing-wrap lsp-notice" role="status">
    <p>{websiteText(copy, "services.service-details.service-details-are-unavailable-right-now") + " "}<a href={`tel:${phone()}`}><Phone aria-hidden="true" />{websiteText(copy, "services.service-details.call") + " "}{brandConfig.displayPhone}</a>{" " + websiteText(copy, "services.service-details.or") + " "}<a href={brandConfig.facebookMessengerUrl}>{websiteText(copy, "services.service-details.message-us")}</a>.</p>
  </section>;
}

function ServiceCard({ catalog, service, status, versions }: { catalog: Pick<BookingCatalog, "services">; service: ServicePackage; status: LandingStatus; versions?: SiteSpotVersions }) {
  return <LandingCard anchor={`service-${service.slug}`} addOn={service.type === "ADD_ON"} duration={durationRange(service)} title={service.name}
    priceTag={<PriceTag service={service} />} arrow={serviceArrow(catalog, undefined, service, status, phone())} photo={servicePhoto(service, versions)}
    action={<a className="landing-text-link lsp-view" href={serviceHref(service.slug)}>View service<ArrowRight aria-hidden="true" /></a>}>
    {service.description && <p className="landing-card-text">{service.description}</p>}
  </LandingCard>;
}

function Cards({ catalog, services, status, versions }: { catalog: Pick<BookingCatalog, "services">; services: ServicePackage[]; status: LandingStatus; versions?: SiteSpotVersions }) {
  const photographed = services.filter((s) => servicePhoto(s, versions)), compact = services.filter((s) => !servicePhoto(s, versions));
  return <>
    {photographed.length > 0 && <div className="landing-grid">{photographed.map((s) => <ServiceCard key={s.id} catalog={catalog} service={s} status={status} versions={versions} />)}</div>}
    {compact.length > 0 && <div className="landing-rate-list">{compact.map((s) => <ServiceCard key={s.id} catalog={catalog} service={s} status={status} versions={versions} />)}</div>}
  </>;
}

export function ServicesListPage({ copy, catalog, status, versions }: { copy?: WebsiteCopy; catalog: BookingCatalog | null; status: LandingStatus; versions?: SiteSpotVersions }) {
  const groups = CATEGORY_ORDER.map((category) => ({ category, services: catalog?.services.filter((s) => s.category === category) ?? [] })).filter((g) => g.services.length);
  return <Shell copy={copy}>
    <Hero copy={copy} photo={pagePhoto("services.hero", versions)} title={websiteText(copy, "services.services-and-prices.our-services")} line={websiteText(copy, "services.services-and-prices.car-motorcycle-care-in-tacloban-city")} book={bookingAction(copy)}
      cue={{ href: groups.length ? `#${categoryAnchor(groups[0].category)}` : "#landing-main", label: "See services" }} />
    {!catalog ? <Unavailable copy={copy} /> : <>
      <nav className="landing-wrap lsp-jump" aria-label="Service categories">
        <ul>{groups.map((g) => <li key={g.category}><a href={`#${categoryAnchor(g.category)}`}>{CATEGORY_LABEL[g.category]}</a></li>)}</ul>
      </nav>
      {groups.map((g, i) => <section key={g.category} id={categoryAnchor(g.category)} className="landing-section landing-wrap lsp-category" aria-labelledby={`${categoryAnchor(g.category)}-title`}>
        <div className="landing-section-heading">
          <div><p className="landing-eyebrow">{String(i + 1).padStart(2, "0")} · {g.services.length} {g.services.length === 1 ? "service" : "services"}</p><h2 id={`${categoryAnchor(g.category)}-title`}>{CATEGORY_LABEL[g.category]}<span className="landing-gold-dot">.</span></h2></div>
        </div>
        <Cards catalog={catalog} services={g.services} status={status} versions={versions} />
      </section>)}
    </>}
  </Shell>;
}

export function ServiceDetailPage({ copy, catalog, service, status, versions }: { copy?: WebsiteCopy; catalog: BookingCatalog; service: ServicePackage; status: LandingStatus; versions?: SiteSpotVersions }) {
  const label = CATEGORY_LABEL[service.category];
  const cover = servicePhoto(service, versions) ?? landingPhoto(CATEGORY_PHOTO[service.category], versions);
  // The About frame shows a second shot: the first gallery photo, else the category's work photo.
  const first = service.gallery[0];
  const aboutPhoto: LandingPhoto | undefined = first ? { src: first.src, alt: "" } : landingPhoto(CATEGORY_PHOTO[service.category], versions);
  const book = serviceArrow(catalog, undefined, service, status, phone());
  const duration = durationRange(service);
  const text = paragraphs(service.longDescription);
  const [lead, ...story] = text.length ? text : [service.description ?? `Ask us about ${service.name}.`];
  const pairs = service.type === "BASE"
    ? catalog.addOnCompatibility.filter((c) => c.baseServiceId === service.id).map((c) => catalog.services.find((s) => s.id === c.addOnServiceId))
    : catalog.addOnCompatibility.filter((c) => c.addOnServiceId === service.id).map((c) => catalog.services.find((s) => s.id === c.baseServiceId));
  const related = [...new Map(pairs.filter((s): s is ServicePackage => !!s).map((s) => [s.id, s])).values()];
  const more = catalog.services.filter((s) => s.category === service.category && s.id !== service.id).slice(0, 3);
  const crumbs = <nav className="lsp-crumbs" aria-label="Breadcrumb"><ol>
    <li><a href={SERVICES_HOME}>{websiteText(copy, "services.service-details.services")}</a></li>
    <li><a href={`${SERVICES_HOME}#${categoryAnchor(service.category)}`}>{label}</a></li>
    <li aria-current="page">{service.name}</li>
  </ol></nav>;
  // Two or more included items get the workshop scene; its shots are the service's own photos, then the shop's.
  const showSteps = service.inclusions.length >= 2;
  const stepPhotos = [cover, ...service.gallery.map((p): LandingPhoto => ({ src: p.src, alt: "" })), landingPhoto(CATEGORY_PHOTO[service.category], versions), landingPhoto("full-detailing", versions), landingPhoto("exterior-detailing", versions)]
    .filter((p, i, all): p is LandingPhoto => !!p && all.findIndex((q) => q?.src === p.src) === i);
  const facts = <><PriceTag service={service} />{duration && <p className="lsp-hero-time">{duration}</p>}</>;
  return <Shell copy={copy}>
    <Hero copy={copy} photo={cover} title={service.name} line={service.description ?? label} crumbs={crumbs} facts={facts}
      book={{ href: book.href, label: status === "PAUSED" ? "Call to book" : "Book this service" }} cue={{ href: "#prices", label: "See prices" }} />

    {/* The landing's About block: a photo frame carrying the title, the lead in the display face, the story in the body face, spec lines. */}
    <section id="about" className="landing-about lsp-about" aria-labelledby="lsp-about-title">
      <div className="landing-about-frame">
        {aboutPhoto && <div className="landing-about-photo">{photoImage(aboutPhoto, "100vw")}</div>}
        <div className="landing-wrap landing-about-heading">
          <p className="landing-eyebrow">{service.type === "ADD_ON" ? `${label} · Add-on` : label}</p>
          <h2 id="lsp-about-title">{websiteText(copy, "services.what-we-do.what-we-do")}<span className="landing-gold-dot">.</span></h2>
        </div>
      </div>
      <div className="landing-wrap landing-about-copy">
        <p className="landing-about-lead">{lead}</p>
        {story.map((p, i) => <p key={i}>{p}</p>)}
        <a className="landing-text-link" href={brandConfig.facebookMessengerUrl}>{websiteText(copy, "services.what-we-do.ask-us-about") + " "}{service.name}<ArrowUpRight aria-hidden="true" /></a>
        <dl className="landing-about-facts">
          <div><dt>{websiteText(copy, "services.what-we-do.price")}</dt><dd>{servicePrice(service)}</dd></div>
          <div><dt>{websiteText(copy, "services.what-we-do.time")}</dt><dd>{duration ?? "Ask the shop"}</dd></div>
          <div><dt>{websiteText(copy, "services.what-we-do.service")}</dt><dd>{service.type === "ADD_ON" ? `${label} add-on` : label}</dd></div>
        </dl>
        {service.inclusions.length > 0 && !showSteps && <div className="lsp-included">
          <h3 className="landing-eyebrow">{websiteText(copy, "services.what-we-do.what-s-included")}</h3>
          <ul>{service.inclusions.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>}
      </div>
    </section>

    {showSteps && <Steps copy={copy} service={service} photos={stepPhotos} />}

    {/* On desktop the gallery pins and slides sideways (landing-service-motion adds is-slide); elsewhere the landing's staggered grid. */}
    {service.gallery.length > 0 && <section id="gallery" className="landing-section landing-wrap landing-gallery lsp-gallery" style={{ "--slides": service.gallery.length } as CSSProperties} aria-labelledby="landing-gallery-title">
      <div className="lsp-slide-viewport">
        <div className="landing-section-heading"><div><p className="landing-eyebrow">{websiteText(copy, "services.gallery.a-closer-look")}</p><h2 id="landing-gallery-title">{service.name}{" " + websiteText(copy, "services.gallery.in-the-shop")}<span className="landing-gold-dot">.</span></h2></div>
          <p className="lsp-slide-counter" aria-hidden="true"><b data-slide>01</b><span>/</span>{String(service.gallery.length).padStart(2, "0")}</p></div>
        <div className="landing-gallery-grid">{service.gallery.map((photo) => <figure key={photo.src}>
          <Image src={photo.src} alt={photo.caption ?? service.name} width={photo.width} height={photo.height} sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 62vw" />
          {photo.caption && <figcaption>{photo.caption}</figcaption>}
        </figure>)}</div>
      </div>
    </section>}

    <section id="prices" className="landing-section landing-wrap landing-ground-muted lsp-prices" aria-labelledby="lsp-prices-title">
      <div className="landing-section-heading"><div><p className="landing-eyebrow">{websiteText(copy, "services.prices.prices")}</p><h2 id="lsp-prices-title">{websiteText(copy, "services.prices.by-vehicle-size")}<span className="landing-gold-dot">.</span></h2></div><p className="landing-muted">{websiteText(copy, "services.prices.the-shop-confirms-inspection-prices-after")}</p></div>
      <ul className="lsp-price-list">{catalog.vehicleCategories.map((size) => {
        const offer = service.offers.find((o) => o.vehicleCategoryId === size.id);
        const time = offer?.state === "OFFERED" ? offer.duration.kind === "TIMED" ? `About ${offer.duration.minutes} min` : offer.duration.kind === "MULTI_DAY" ? "Multi-day" : null : null;
        return <li key={size.id}>
          <div><p className="lsp-size">{size.name}</p>{size.description && <p className="lsp-size-note">{size.description}</p>}</div>
          <div className="lsp-size-price"><PriceTag service={service} size={size} />{time && <p className="lsp-size-note">{time}</p>}</div>
        </li>;
      })}</ul>
    </section>

    {related.length > 0 && <section className="landing-section landing-wrap lsp-related" aria-labelledby="lsp-related-title">
      <div className="landing-section-heading"><div><p className="landing-eyebrow">{service.type === "BASE" ? "Add-ons" : "Works with"}</p><h2 id="lsp-related-title">{service.type === "BASE" ? "Pair it with" : "Add it to"}<span className="landing-gold-dot">.</span></h2></div></div>
      <ul className="lsp-chips">{related.map((s) => <li key={s.id}><a href={serviceHref(s.slug)}>{s.name}<ArrowUpRight aria-hidden="true" /></a></li>)}</ul>
    </section>}

    {more.length > 0 && <section className="landing-section landing-wrap lsp-more" aria-labelledby="lsp-more-title">
      <div className="landing-section-heading"><div><p className="landing-eyebrow">{label}</p><h2 id="lsp-more-title">{websiteText(copy, "services.service-details.more-services")}<span className="landing-gold-dot">.</span></h2></div>
        <a className="landing-text-link" href={`${SERVICES_HOME}#${categoryAnchor(service.category)}`}>{websiteText(copy, "services.service-details.all") + " "}{label.toLowerCase()}<ArrowRight aria-hidden="true" /></a></div>
      <Cards catalog={catalog} services={more} status={status} versions={versions} />
    </section>}

    <div className="landing-wrap lsp-back"><a className="landing-text-link" href={SERVICES_HOME}><ArrowLeft aria-hidden="true" />{websiteText(copy, "services.service-details.all-services")}</a></div>
  </Shell>;
}
