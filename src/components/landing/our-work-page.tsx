import Image from "next/image";
import { Info } from "lucide-react";
import { brandConfig } from "@/config/brand";
import type { LandingStatus } from "@/server/landing/status";
import { LandingHeader } from "./landing-header";
import { LandingFooter } from "./landing-footer";
import { LandingLifecycle } from "./landing-lifecycle";
import { landingPhoto } from "./landing-photos";
import { bookingAction } from "./landing-model";
import "./landing.css";
import "./our-work.css";

const LANDING = "/preview/landing";

// Built from the landing's own sections (hero, "What we do" stage, visit cards, gallery slots, closing band) so both pages read as one site.
// Each step says only what its own shop photo shows, so the page makes no claim the shop has not shown.
const STEPS = [
  { key: "wash", name: "Wash", photo: "signature-wash", body: "We wash your vehicle and dry it by hand with microfiber towels." },
  { key: "polish", name: "Polish", photo: "exterior-detailing", body: "Detailing brings back the gloss with machine polishing and multi-stage paint correction." },
  { key: "prep", name: "Prep", photo: "kenzo-graphene", body: "Before a graphene coating, the paint is cleaned with a panel-prep spray so the coating goes onto clean paint." },
  { key: "coat", name: "Coat", photo: "eclipse-graphene", body: "The graphene coating goes on by hand with an applicator, one panel at a time." },
] as const;

// What a customer gets: each card is something the website itself already does.
const PROMISES = [
  { title: "A price before you book", body: "Choose your vehicle size and see the price of each service.", href: `${LANDING}#services`, label: "See services and prices" },
  { title: "A time you can plan around", body: "Every service shows how long it takes on its card.", href: `${LANDING}#services`, label: "See service times" },
  { title: "A booking you can change", body: "Change your booking online with the details from your booking.", href: "/book/manage", label: "Manage booking" },
] as const;

export function OurWorkPage({ status }: { status: LandingStatus }) {
  const phone = brandConfig.contactPhone.replace(/\s/g, "");
  const tel = `tel:${phone}`;
  const booking = bookingAction(status, phone);
  const gold = (id?: string) => <a id={id} className="landing-pill landing-gold" href={booking.href}>{booking.label}</a>;
  const pausedLine = "Online booking is paused. Call or message us to book.";
  const photo = (slug: string, sizes: string) => { const p = landingPhoto(slug)!; return <Image src={p.src} alt={p.alt} width={1600} height={1200} sizes={sizes} className={p.contain ? "our-work-contain" : undefined} style={p.position ? { objectPosition: p.position } : undefined} />; };
  return <div className="landing" data-landing-preview>
    <a className="landing-skip" href="#landing-main">Skip to content</a>
    <div className="landing-preview-note">Website preview. Some sections are not finished yet.</div>
    <LandingHeader logo={brandConfig.logoUrl} label={booking.label} href={booking.href} phone={phone} base={LANDING} />
    <main id="landing-main">
      <section id="top" className="landing-hero">
        <div className="landing-media"><div className="landing-media-frame"><div className="landing-media-layer">
          {/* The landing hero's still frame (already-public shop footage); phones get the approved whole-car frame. */}
          <picture><source media="(max-width: 767px)" srcSet="/media/home/hero-poster-720.jpg" width={1280} height={720} /><img src="/media/preview/hero-terminal.webp" alt="" width="1920" height="1080" fetchPriority="high" /></picture>
        </div></div></div>
        <div className="landing-wrap landing-hero-copy">
          <span className="landing-word" aria-hidden="true">ZEUS</span>
          <h1>Our work</h1>
          <p className="landing-lede">What we do to your car or motorcycle in the shop, and what you get when you drive it home.</p>
          <div id="landing-hero-actions" className="landing-actions">{gold()}<a className="landing-pill landing-outline" href="#work">See how we work</a></div>
          {status === "PAUSED" && <p className="landing-status"><Info aria-hidden="true" /><span>{pausedLine}</span></p>}
          {status === "UNKNOWN" && <p className="landing-status"><Info aria-hidden="true" /><span>We could not check online booking just now. <a href={tel}>Call the shop</a></span></p>}
          <p className="landing-hero-address">{brandConfig.location} · <a href={tel}>Call {brandConfig.displayPhone} to confirm hours</a></p>
        </div>
      </section>
      <section id="work" className="landing-section landing-wrap landing-stage" aria-labelledby="our-work-title">
        <h2 id="our-work-title">How we work on your vehicle</h2>
        <div className="landing-stage-grid">
          <div className="landing-stage-names">{STEPS.map((step) => <div key={step.key} className="landing-step" data-step={step.key}>
            <h3 className="landing-step-name">{step.name}</h3>
            {/* Below 1024 px the photo sits with its step; from 1024 px the photos pass in their own column. Only one copy is displayed at any width. */}
            <div className="landing-step-photo">{photo(step.photo, "(max-width: 767px) 100vw, 60vw")}</div>
            <p className="our-work-step-body">{step.body}</p>
          </div>)}</div>
          <div className="landing-stage-photos">{STEPS.map((step) => <div key={step.key} className="landing-stage-photo" data-step={step.key}>{photo(step.photo, "(min-width: 1024px) 700px, 100vw")}</div>)}</div>
        </div>
      </section>
      <section id="promise" className="landing-section landing-wrap landing-ground-muted" aria-labelledby="our-work-promise-title">
        <h2 id="our-work-promise-title">What you get from us</h2>
        <p className="landing-visit-address">Clear prices, clear times</p>
        <div className="landing-visit">{PROMISES.map((p) => <div key={p.title} className="landing-card landing-visit-card">
          <h3>{p.title}</h3>
          <p>{p.body}</p>
          <a className="landing-pill landing-outline" href={p.href}>{p.label}</a>
        </div>)}</div>
        <aside className="landing-feedback"><h3>Customer feedback</h3><p className="landing-muted">Customer feedback will appear here.</p></aside>
      </section>
      <section id="gallery" className="landing-section landing-wrap landing-gallery" aria-labelledby="our-work-gallery-title">
        <h2 id="our-work-gallery-title">From the shop floor</h2>
        <p className="landing-muted">See our latest finished cars on <a href={brandConfig.facebookPageUrl}>Facebook</a> and <a href={brandConfig.instagram}>Instagram {brandConfig.instagramHandle}</a>.</p>
        <div className="landing-gallery-slots">
          <div className="our-work-shot">{photo("basic-wash", "(max-width: 767px) 100vw, 700px")}</div>
          <div className="our-work-shot landing-gallery-small">{photo("arcane-graphene", "(max-width: 767px) 100vw, 500px")}</div>
        </div>
      </section>
      <section className="landing-band" aria-labelledby="landing-band-title">
        <div className="landing-band-stage">
          <div className="landing-wrap landing-band-copy">
            <span className="landing-hairline" aria-hidden="true" />
            <h2 id="landing-band-title" className="landing-band-line">Bring your vehicle in</h2>
            <p className="landing-band-line landing-muted">{status === "PAUSED" ? pausedLine : `Book online, or call ${brandConfig.displayPhone} to ask about hours and prices.`}</p>
            <div id="landing-closing-cta" className="landing-actions landing-band-line">{gold()}<a href={tel}>Call {brandConfig.displayPhone}</a></div>
          </div>
          <div className="landing-band-media">
            {/* Same approved DSC00749 derivative and doors as the landing's closing band. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/landing/full-detailing.webp" alt="Detailer machine-polishing the hood of a white pickup" width="1600" height="1200" loading="lazy" decoding="async" />
            <span className="landing-door landing-door-left" aria-hidden="true" /><span className="landing-door landing-door-right" aria-hidden="true" />
          </div>
        </div>
      </section>
    </main>
    <LandingFooter tel={tel} base={LANDING} />
    <LandingLifecycle />
  </div>;
}
