import type { ReactNode } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Phone } from "lucide-react";
import { brandConfig } from "@/config/brand";
import type { BookingCatalog, CatalogServiceKind, ServicePackage } from "@/types/catalog-contracts";
import type { LandingStatus } from "@/server/landing/status";
import { LandingHeader } from "./landing-header";
import { LandingFooter } from "./landing-footer";
import { ServicePagesMotion } from "./landing-service-motion";
import { LandingCard } from "./landing-card";
import { PriceTag } from "./landing-price-tag";
import { CATEGORY_LABEL } from "./landing-pages";
import { landingPhoto, servicePhoto, type LandingPhoto } from "./landing-photos";
import { bookingAction, serviceArrow } from "./landing-model";
import "./landing.css";
import "./landing-service-pages.css";

// The public service pages: /services lists every service by category, /services/<slug> shows one service with its
// admin photos (cover and gallery), long description, prices per vehicle size and what is included.
export const SERVICES_HOME = "/services";
export const serviceHref = (slug: string) => `${SERVICES_HOME}/${encodeURIComponent(slug)}`;
const CATEGORY_ORDER: CatalogServiceKind[] = ["WASH", "DETAILING", "GRAPHENE", "TINT", "PPF", "REPAINT"];
// A category's backdrop when a service has no photo of its own (the landing's approved work photos).
const CATEGORY_PHOTO: Record<CatalogServiceKind, string> = { WASH: "signature-wash", DETAILING: "exterior-detailing", GRAPHENE: "arcane-graphene", TINT: "full-detailing", PPF: "full-detailing", REPAINT: "exterior-detailing" };
const categoryAnchor = (c: CatalogServiceKind) => `category-${c.toLowerCase()}`;
const phone = () => brandConfig.contactPhone.replace(/\s/g, "");

// Over every vehicle size: "About 45 min", "About 45–90 min" or "Multi-day".
export function durationRange(service: Pick<ServicePackage, "offers">): string | null {
  const offered = service.offers.filter((o) => o.state === "OFFERED");
  if (offered.some((o) => o.duration.kind === "MULTI_DAY")) return "Multi-day";
  const minutes = offered.flatMap((o) => o.duration.kind === "TIMED" ? [o.duration.minutes] : []);
  if (!minutes.length) return null;
  const low = Math.min(...minutes), high = Math.max(...minutes);
  return low === high ? `About ${low} min` : `About ${low}–${high} min`;
}

// Blank lines split the admin's long description into paragraphs (single line breaks stay, white-space: pre-line).
export const paragraphs = (text: string | null) => (text ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

function Shell({ children }: { children: ReactNode }) {
  const booking = bookingAction();
  return <div className="landing lsp" data-landing-preview="">
    <a className="landing-skip" href="#landing-main">Skip to content</a>
    <div className="landing-progress" aria-hidden="true" />
    <LandingHeader logo={brandConfig.logoUrl} label={booking.label} href={booking.href} />
    <main id="landing-main">{children}</main>
    <LandingFooter home="/preview/landing" />
    <ServicePagesMotion />
  </div>;
}

function Hero({ photo, eyebrow, title, children, crumbs }: { photo?: LandingPhoto; eyebrow: string; title: string; children?: ReactNode; crumbs?: ReactNode }) {
  return <section id="top" className="lsp-hero" aria-labelledby="lsp-title">
    {photo && <div className={photo.contain ? "lsp-hero-photo lsp-hero-photo-contain" : "lsp-hero-photo"} aria-hidden="true">
      <Image src={photo.src} alt="" width={1600} height={1200} sizes="100vw" priority style={photo.position ? { objectPosition: photo.position } : undefined} />
    </div>}
    <div className="landing-wrap lsp-hero-copy">
      {crumbs}
      <p className="landing-eyebrow">{eyebrow}</p>
      <h1 id="lsp-title"><span className="lsp-line"><span>{title}<span className="landing-gold-dot">.</span></span></span></h1>
      {children}
    </div>
  </section>;
}

function Actions({ book }: { book: { href: string; label: string } }) {
  return <div id="landing-hero-actions" className="lsp-actions">
    <a className="landing-pill landing-gold landing-kbtn" href={book.href}><span className="landing-k-label"><span>{book.label}</span></span><span className="landing-k-arrow"><ArrowRight aria-hidden="true" /></span></a>
    <a className="landing-kbtn landing-k-outline" href={brandConfig.facebookMessengerUrl}><span className="landing-k-label"><span>Message us</span></span><span className="landing-k-arrow"><ArrowUpRight aria-hidden="true" /></span></a>
  </div>;
}

function Unavailable() {
  return <section className="landing-section landing-wrap lsp-notice" role="status">
    <p>Service details are unavailable right now. <a href={`tel:${phone()}`}><Phone aria-hidden="true" />Call {brandConfig.displayPhone}</a> or <a href={brandConfig.facebookMessengerUrl}>message us</a>.</p>
  </section>;
}

function ServiceCard({ catalog, service, status }: { catalog: Pick<BookingCatalog, "services">; service: ServicePackage; status: LandingStatus }) {
  const href = serviceHref(service.slug);
  return <LandingCard anchor={`service-${service.slug}`} addOn={service.type === "ADD_ON"} duration={durationRange(service)} title={service.name}
    priceTag={<PriceTag service={service} />} arrow={serviceArrow(catalog, undefined, service, status, phone())} photo={servicePhoto(service)}
    action={<a className="landing-text-link lsp-view" href={href}>View service<ArrowRight aria-hidden="true" /></a>}>
    {service.description && <p className="landing-card-text">{service.description}</p>}
  </LandingCard>;
}

function Cards({ catalog, services, status }: { catalog: Pick<BookingCatalog, "services">; services: ServicePackage[]; status: LandingStatus }) {
  const photographed = services.filter((s) => servicePhoto(s)), compact = services.filter((s) => !servicePhoto(s));
  return <>
    {photographed.length > 0 && <div className="landing-grid">{photographed.map((s) => <ServiceCard key={s.id} catalog={catalog} service={s} status={status} />)}</div>}
    {compact.length > 0 && <div className="landing-rate-list">{compact.map((s) => <ServiceCard key={s.id} catalog={catalog} service={s} status={status} />)}</div>}
  </>;
}

export function ServicesListPage({ catalog, status }: { catalog: BookingCatalog | null; status: LandingStatus }) {
  const groups = CATEGORY_ORDER.map((category) => ({ category, services: catalog?.services.filter((s) => s.category === category) ?? [] })).filter((g) => g.services.length);
  return <Shell>
    <Hero photo={landingPhoto("signature-wash")} eyebrow="Services and prices" title="Our services">
      <p className="lsp-lede">Car and motorcycle care in Tacloban City. Open a service to see its photos, the price for each vehicle size and what&apos;s included.</p>
      <Actions book={bookingAction()} />
    </Hero>
    {!catalog ? <Unavailable /> : <>
      <nav className="landing-wrap lsp-jump" aria-label="Service categories">
        <ul>{groups.map((g) => <li key={g.category}><a href={`#${categoryAnchor(g.category)}`}>{CATEGORY_LABEL[g.category]}</a></li>)}</ul>
      </nav>
      {groups.map((g, i) => <section key={g.category} id={categoryAnchor(g.category)} className="landing-section landing-wrap lsp-category" aria-labelledby={`${categoryAnchor(g.category)}-title`}>
        <div className="landing-section-heading">
          <div><p className="landing-eyebrow">{String(i + 1).padStart(2, "0")}</p><h2 id={`${categoryAnchor(g.category)}-title`}>{CATEGORY_LABEL[g.category]}<span className="landing-gold-dot">.</span></h2></div>
          <p className="landing-muted">{g.services.length} {g.services.length === 1 ? "service" : "services"}</p>
        </div>
        <Cards catalog={catalog} services={g.services} status={status} />
      </section>)}
    </>}
  </Shell>;
}

export function ServiceDetailPage({ catalog, service, status }: { catalog: BookingCatalog; service: ServicePackage; status: LandingStatus }) {
  const cover = servicePhoto(service) ?? landingPhoto(CATEGORY_PHOTO[service.category]);
  const book = serviceArrow(catalog, undefined, service, status, phone());
  const duration = durationRange(service);
  const text = paragraphs(service.longDescription);
  const pairs = service.type === "BASE"
    ? catalog.addOnCompatibility.filter((c) => c.baseServiceId === service.id).map((c) => catalog.services.find((s) => s.id === c.addOnServiceId))
    : catalog.addOnCompatibility.filter((c) => c.addOnServiceId === service.id).map((c) => catalog.services.find((s) => s.id === c.baseServiceId));
  const related = [...new Map(pairs.filter((s): s is ServicePackage => !!s).map((s) => [s.id, s])).values()];
  const more = catalog.services.filter((s) => s.category === service.category && s.id !== service.id).slice(0, 3);
  const crumbs = <nav className="lsp-crumbs" aria-label="Breadcrumb"><ol>
    <li><a href={SERVICES_HOME}>Services</a></li>
    <li><a href={`${SERVICES_HOME}#${categoryAnchor(service.category)}`}>{CATEGORY_LABEL[service.category]}</a></li>
    <li aria-current="page">{service.name}</li>
  </ol></nav>;
  return <Shell>
    <Hero photo={cover} eyebrow={service.type === "ADD_ON" ? `${CATEGORY_LABEL[service.category]} · Add-on` : CATEGORY_LABEL[service.category]} title={service.name} crumbs={crumbs}>
      {service.description && <p className="lsp-lede">{service.description}</p>}
      <div className="lsp-facts"><PriceTag service={service} />{duration && <p className="lsp-fact">{duration}</p>}</div>
      <Actions book={{ href: book.href, label: status === "PAUSED" ? "Call to book" : "Book this service" }} />
    </Hero>

    <section className="landing-section landing-wrap lsp-about" aria-labelledby="lsp-about-title">
      <div className="landing-section-heading"><div><p className="landing-eyebrow">The service</p><h2 id="lsp-about-title">What we do<span className="landing-gold-dot">.</span></h2></div></div>
      <div className="lsp-about-grid">
        <div className="lsp-text">{text.length ? text.map((p, i) => <p key={i}>{p}</p>) : <p>{service.description ?? `Ask us about ${service.name}.`}</p>}</div>
        {service.inclusions.length > 0 && <div className="lsp-included">
          <h3>What&apos;s included</h3>
          <ul>{service.inclusions.map((item) => <li key={item}><Check aria-hidden="true" />{item}</li>)}</ul>
        </div>}
      </div>
    </section>

    {service.gallery.length > 0 && <section className="landing-section landing-wrap lsp-gallery" aria-labelledby="lsp-gallery-title">
      <div className="landing-section-heading"><div><p className="landing-eyebrow">Photos</p><h2 id="lsp-gallery-title">A closer look<span className="landing-gold-dot">.</span></h2></div></div>
      <ul className="lsp-gallery-grid">{service.gallery.map((photo) => <li key={photo.src}><figure>
        <Image src={photo.src} alt={photo.caption ?? service.name} width={photo.width} height={photo.height} sizes="(max-width: 767px) 100vw, (max-width: 1264px) 50vw, 600px" />
        {photo.caption && <figcaption>{photo.caption}</figcaption>}
      </figure></li>)}</ul>
    </section>}

    <section className="landing-section landing-wrap landing-ground-muted lsp-prices" aria-labelledby="lsp-prices-title">
      <div className="landing-section-heading"><div><p className="landing-eyebrow">Prices</p><h2 id="lsp-prices-title">By vehicle size<span className="landing-gold-dot">.</span></h2></div><p className="landing-muted">The shop confirms inspection prices after seeing your vehicle.</p></div>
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
      <div className="landing-section-heading"><div><p className="landing-eyebrow">{CATEGORY_LABEL[service.category]}</p><h2 id="lsp-more-title">More services<span className="landing-gold-dot">.</span></h2></div>
        <a className="landing-text-link" href={`${SERVICES_HOME}#${categoryAnchor(service.category)}`}>All {CATEGORY_LABEL[service.category].toLowerCase()}<ArrowRight aria-hidden="true" /></a></div>
      <Cards catalog={catalog} services={more} status={status} />
    </section>}

    <div className="landing-wrap lsp-back"><a className="landing-text-link" href={SERVICES_HOME}><ArrowLeft aria-hidden="true" />All services</a></div>
  </Shell>;
}
