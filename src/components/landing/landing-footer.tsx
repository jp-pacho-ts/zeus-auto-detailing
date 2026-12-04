import Image from "next/image";
import { MessageCircle, Phone } from "lucide-react";
import { brandConfig } from "@/config/brand";

// Shared by the landing and Our work pages. base: the landing page's path when the footer sits on another page.
export function LandingFooter({ tel, base = "" }: { tel: string; base?: string }) {
  return <footer className="landing-footer"><div className="landing-wrap">
    <div className="landing-footer-grid">
      <div><Image src={brandConfig.logoUrl} alt="Zeus Auto Detailing" width="132" height="52" /><p className="landing-muted">{brandConfig.address}</p>
        <div className="landing-icons"><a href={tel} aria-label="Call Zeus"><Phone aria-hidden="true" /></a><a href={brandConfig.facebookMessengerUrl} aria-label="Zeus on Messenger"><MessageCircle aria-hidden="true" /></a><a href={brandConfig.instagram} aria-label="Zeus on Instagram"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></svg></a></div>
      </div>
      <nav aria-label="Footer"><ul className="landing-footer-links"><li><a href={`${base}#services`}>Services</a></li><li><a href={`${base}#estimate`}>Prices</a></li><li><a href={`${base}#visit`}>Visit</a></li><li><a href="/book/manage">Manage booking</a></li><li><a href="/admin/login">Staff login</a></li><li><a href="#top">Back to top</a></li></ul></nav>
    </div>
    <p className="landing-copyright">© {new Date().getFullYear()} {brandConfig.businessName}</p>
  </div></footer>;
}
