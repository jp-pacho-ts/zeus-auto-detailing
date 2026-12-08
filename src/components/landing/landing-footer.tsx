import { websiteText, type WebsiteCopy } from "@/lib/website-copy";
import { ArrowUpRight, MessageCircle, Phone } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { bookingAction } from "./landing-model";

// Shared by the landing, about and partners previews; base is the landing path when the footer sits on another page.
export function LandingFooter({ copy, base = "", showReviews = true }: { copy?: WebsiteCopy; base?: string; showReviews?: boolean }) {
  const tel = `tel:${brandConfig.contactPhone.replace(/\s/g, "")}`;
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(brandConfig.mapCoordinates)}`;
  const booking = bookingAction(copy);
  return <footer id="site-footer" className="landing-footer landing-wrap">
    {/* LE 2026-11-20: four labelled columns, an oversized ZEUS signature and a quiet bottom line (no back-to-top). */}
    <div className="landing-footer-grid">
      <div className="landing-footer-location">
        <h2 className="landing-footer-heading">{websiteText(copy, "shared.footer.visit")}</h2>
        <address className="landing-footer-address"><strong>{brandConfig.location}</strong><span>{brandConfig.landmark}</span></address>
        <a className="landing-text-link" href={directions} target="_blank" rel="noreferrer" aria-label="Get directions, opens Google Maps">{websiteText(copy, "shared.footer.get-directions")}<ArrowUpRight aria-hidden="true" /></a>
      </div>
      <nav aria-labelledby="landing-footer-explore">
        <h2 id="landing-footer-explore" className="landing-footer-heading">{websiteText(copy, "shared.footer.explore")}</h2>
        <ul className="landing-footer-links">
          <li><a href="/about">{websiteText(copy, "shared.footer.about")}</a></li>
          <li><a href={`${base}#services`}>{websiteText(copy, "shared.footer.services-and-prices")}</a></li>
          <li><a href={`${base}#estimate`}>{websiteText(copy, "shared.footer.get-an-estimate")}</a></li>
          {showReviews && <li><a href={`${base}#reviews`}>{websiteText(copy, "shared.footer.reviews")}</a></li>}
          <li><a href="/ourwork">{websiteText(copy, "shared.hamburger-menu.our-work")}</a></li>
          <li><a href="/partners">{websiteText(copy, "shared.footer.partners")}</a></li>
          <li><a href={`${base}#visit`}>{websiteText(copy, "shared.footer.visit-the-shop")}</a></li>
        </ul>
      </nav>
      <div>
        <h2 className="landing-footer-heading">{websiteText(copy, "shared.footer.booking")}</h2>
        <ul className="landing-footer-links">
          <li><a href={booking.href}>{booking.label}</a></li>
          <li><a href="/book/manage">{websiteText(copy, "shared.footer.manage-booking")}</a></li>
        </ul>
      </div>
      <div>
        <h2 className="landing-footer-heading">{websiteText(copy, "shared.footer.contact")}</h2>
        <ul className="landing-footer-links landing-footer-contact">
          <li><a href={tel}><Phone aria-hidden="true" />{brandConfig.displayPhone}</a></li>
          <li><a href={brandConfig.facebookMessengerUrl}><MessageCircle aria-hidden="true" />{websiteText(copy, "shared.footer.messenger")}</a></li>
          <li><a href={brandConfig.instagram}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></svg>{websiteText(copy, "shared.footer.instagram")}</a></li>
        </ul>
      </div>
    </div>
    {/* Oversized ZEUS signature: the real logo letters (zeus-wordmark-mask.png, a 3x re-sharpened cut of logo.png) filled with a gold fade; decorative. */}
    <div className="landing-footer-mark" aria-hidden="true" />
    <div className="landing-footer-bottom">
      <p className="landing-copyright">© {new Date().getFullYear()} {brandConfig.businessName}</p>
      <p className="landing-footer-tag">{websiteText(copy, "shared.footer.car-motorcycle-detailing-tacloban-city")}</p>
    </div>
  </footer>;
}
