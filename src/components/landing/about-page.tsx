import Image from "next/image";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { LandingHeader } from "./landing-header";
import { LandingHeroAction } from "./landing-hero-action";
import { LandingFooter } from "./landing-footer";
import { LandingLifecycle } from "./landing-lifecycle";
import { servicePage } from "./landing-pages";
import { landingPhoto } from "./landing-photos";
import { bookingAction } from "./landing-model";
import { SiteGallery } from "./site-gallery";
import type { SiteGalleryItem } from "@/lib/site-media";
import "./landing.css";

const LANDING = "/preview/landing";
const SERVICES = [
  { page: "wash", link: "Wash", title: "Road grime and buildup", text: "Clear away dust, mud and the buildup of everyday driving." },
  { page: "detailing", link: "Detailing", title: "A cabin due for a deep clean", text: "Explore interior detailing for seats, carpets and other surfaces that see daily use." },
  { page: "graphene-coating", link: "Graphene coating", title: "Paint worth protecting", text: "Compare graphene coating packages for added paint protection." },
] as const;

// Built from the /preview/landing sections (hero, About frame, concern list, gallery, closing band, footer) so both pages read as one site.
// Copy is the landing's approved About and service text; the shop's own story is not in the repo yet, so none is invented.
export function AboutPage({ gallery }: { gallery?: readonly SiteGalleryItem[] } = {}) {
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
            <span className="landing-hero-line landing-hero-sub"><span>Car &amp; motorcycle detailing in Tacloban City</span></span>
          </h1>
          <a className="landing-scroll-cue" href="#about" aria-label="Discover Zeus, the shop and its approach"><span>Discover Zeus</span><ArrowDown aria-hidden="true" /></a>
          <div className="landing-hero-bar">
            <div id="landing-hero-actions" className="landing-actions"><LandingHeroAction href={booking.href} label={booking.label} /><a className="landing-hero-manage" href={`${LANDING}#care`}>Our services<ArrowUpRight aria-hidden="true" /></a></div>
          </div>
        </div>
      </section>

      <section id="about" className="landing-about" aria-labelledby="landing-about-title" tabIndex={-1}>
        <div className="landing-about-frame">
          <div className="landing-about-photo">{photo("exterior-detailing", "100vw")}</div>
          <div className="landing-wrap landing-about-heading">
            <p className="landing-eyebrow">About Zeus</p>
            <h2 id="landing-about-title">Professional care for your vehicle<span className="landing-gold-dot">.</span></h2>
          </div>
        </div>
        <div className="landing-wrap landing-about-copy">
          <p className="landing-about-lead">Car and motorcycle detailing in Tacloban City.</p>
          <p>We handle everything from routine washes to interior and exterior detailing. For owners looking to protect their paint, we also offer graphene coating packages.</p>
          <p>Tell us what you drive and what you want to improve. We can recommend a service based on the condition of your vehicle and how you use it.</p>
          <a className="landing-text-link" href={brandConfig.facebookMessengerUrl}>Ask us about detailing<ArrowUpRight aria-hidden="true" /></a>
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
          <article className="landing-concern" key={s.page}>
            <h3><a href={servicePage(s.page)}><span>{s.link}</span>{s.title}<ArrowUpRight aria-hidden="true" /></a></h3>
            <p>{s.text}</p>
          </article>
        ))}</div>
      </section>

      <section id="gallery" className="landing-section landing-wrap landing-gallery" aria-labelledby="landing-gallery-title">
        <div className="landing-section-heading"><div><p className="landing-eyebrow">Inside the shop</p><h2 id="landing-gallery-title">Photographed at Zeus<span className="landing-gold-dot">.</span></h2></div><p className="landing-muted">From the first wash to the final coat.</p></div>
        <div className="landing-gallery-grid"><figure>{photo("arcane-graphene", "(max-width: 767px) 100vw, 60vw")}<figcaption>Beyond the shine <span>Coating application</span></figcaption></figure><figure>{photo("basic-wash", "(max-width: 767px) 100vw, 40vw")}<figcaption>The finishing touch <span>Wash</span></figcaption></figure></div>
        <SiteGallery items={gallery} fallback={[]} />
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
            <img src={landingPhoto("eclipse-graphene")!.src} alt="Detailer applying coating to a white pickup's hood with an applicator block" width="1600" height="1200" loading="lazy" decoding="async" />
          </div>
        </div>
      </section>
    </main>
    <LandingFooter base={LANDING} />
    <LandingLifecycle />
  </div>;
}
