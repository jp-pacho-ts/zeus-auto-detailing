"use client";
import { websiteText, type WebsiteCopy } from "@/lib/website-copy";
import { type CSSProperties, type ReactElement, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUpRight, Check, ChevronLeft, ChevronRight, CircleAlert, Minus, Plus } from "lucide-react";
import type { BookingCatalog, BookingQuote, CatalogSelection, ServicePackage, VehicleBodyType } from "@/types/catalog-contracts";
import { BODY_TYPES_BY_SIZE, BODY_TYPE_LABEL, MAX_SELECTION_LINES } from "@/types/catalog-contracts";
import { brandConfig } from "@/config/brand";
import type { LandingStatus } from "@/server/landing/status";
import { bookingAction, bookingHref, estimateLabels, money, pruneSelection, quoteFailure, selectionKey, serviceArrow, type QuoteAnswer } from "./landing-model";
import { LandingCard } from "./landing-card";
import { PriceTag } from "./landing-price-tag";
import { LandingDetails } from "./landing-details";
import { pagePhoto, servicePhoto, type LandingPhoto } from "./landing-photos";

export type DisplayCatalog = Omit<BookingCatalog, "catalogReleaseId" | "catalogVersion">;
const CATEGORIES = ["WASH", "DETAILING", "GRAPHENE", "TINT", "PPF", "REPAINT"] as const;
const LABELS = { WASH: "Wash", DETAILING: "Detailing", GRAPHENE: "Graphene", TINT: "Tint", PPF: "PPF", REPAINT: "Repaint" };
const subscribe = () => () => {};
// Public fields only; no signed token/release/queue or server quote object is retained in state.
type Estimate = Pick<BookingQuote, "lines" | "totalPriceCentavos" | "estimatedTotalCentavos">;
export function LandingServices({ copy, catalog, phone, messenger, status }: { copy?: WebsiteCopy; catalog: DisplayCatalog; phone: string; messenger: string; status: LandingStatus }) {
  const enhanced = useSyncExternalStore(subscribe, () => true, () => false);
  const [category, setCategory] = useState<string>("WASH");
  const [sizeId, setSizeId] = useState("");
  const [body, setBody] = useState<VehicleBodyType | undefined>();
  const [lines, setLines] = useState<CatalogSelection["lines"]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [result, setResult] = useState<{ key: string; revision: number; vehicle: string; quote: Estimate } | null>(null);
  const active = useRef<AbortController | null>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const revision = useRef(0);
  const [version, setVersion] = useState(0);
  const booking = bookingAction();
  const size = catalog.vehicleCategories.find((s) => s.id === sizeId);
  const bodies = size ? BODY_TYPES_BY_SIZE[size.code] : undefined;
  const key = selectionKey(sizeId, body, lines);
  useEffect(() => () => active.current?.abort(), []);
  // P1-90: the process stage links to a category (#services-WASH) or a card (#service-basic-wash); open its tab, then show the target.
  useEffect(() => {
    const go = () => {
      const target = decodeURIComponent(location.hash.slice(1));
      const next = target.startsWith("services-") ? target.slice(9) : catalog.services.find((s) => `service-${s.slug}` === target)?.category;
      if (!next || !(CATEGORIES as readonly string[]).includes(next)) return;
      setCategory(next);
      requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView());
    };
    go();
    addEventListener("hashchange", go);
    return () => removeEventListener("hashchange", go);
  }, [catalog]);
  useEffect(() => {
    if (!remaining) return;
    const timer = setTimeout(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [remaining]);
  const edit = () => { revision.current++; setVersion(revision.current); setError(""); setNote(""); };
  const setVehicle = (id: string) => { edit(); setSizeId(id); setBody(undefined); };
  const vehicleFilters = (prefix: string) => <div className="landing-filter-selects">
    <label className="landing-select" htmlFor={`${prefix}-size`}><span>{websiteText(copy, "landing.services-and-prices.vehicle-size")}</span><select id={`${prefix}-size`} value={sizeId} onChange={(e) => setVehicle(e.target.value)}><option value="">{websiteText(copy, "landing.services-and-prices.choose-a-size")}</option>{catalog.vehicleCategories.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
    {bodies && <label className="landing-select" htmlFor={`${prefix}-body`}><span>{websiteText(copy, "landing.services-and-prices.body-type")}</span><select id={`${prefix}-body`} value={body ?? ""} onChange={(e) => { edit(); setBody(e.target.value as VehicleBodyType || undefined); }}><option value="">{websiteText(copy, "landing.services-and-prices.choose-a-body-type")}</option>{bodies.map((b) => <option key={b} value={b}>{BODY_TYPE_LABEL[b]}</option>)}</select></label>}
  </div>;
  const toggle = (service: ServicePackage, checked: boolean) => {
    edit();
    if (checked && lines.length >= MAX_SELECTION_LINES) { setError("Choose at most 10 services."); return; }
    const next = checked ? [...lines, { serviceId: service.id, quantity: 1 }] : lines.filter((l) => l.serviceId !== service.id);
    const kept = pruneSelection(catalog, next);
    const removed = next.filter((l) => !kept.includes(l)).map((l) => catalog.services.find((s) => s.id === l.serviceId)?.name).join(", ");
    if (removed) setNote(`${removed} was removed. It needs a main service.`);
    setLines(kept);
  };
  const chooseTab = (next: string) => { setCategory(next); };
  const focusTab = (index: number) => {
    const buttons = tabs.current?.querySelectorAll<HTMLAnchorElement>("[role=tab]");
    const tab = buttons?.[(index + CATEGORIES.length) % CATEGORIES.length];
    tab?.focus({ preventScroll: true });
    if (tab && tabs.current) tabs.current.scrollLeft += tab.offsetLeft - tabs.current.offsetLeft - 12;
  };
  const card = (service: ServicePackage, photo?: LandingPhoto) => {
    const offer = service.offers.find((o) => o.vehicleCategoryId === sizeId);
    const picked = lines.find((l) => l.serviceId === service.id);
    const compatible = service.type === "BASE" || catalog.addOnCompatibility.some((c) => c.addOnServiceId === service.id && lines.some((l) => l.serviceId === c.baseServiceId));
    // A disabled toggle always says why (17.4).
    const reason = picked || !enhanced ? null : !compatible ? "Add a main service first" : lines.length >= MAX_SELECTION_LINES ? "Limit of 10 reached" : null;
    const unavailable = !picked && offer?.onlineBooking === "UNAVAILABLE";
    // The admin's time line wins over the booking duration (20261208020000).
    const duration = service.durationLabel ? service.durationLabel : offer?.duration.kind === "TIMED" ? `About ${offer.duration.minutes} min` : offer?.duration.kind === "MULTI_DAY" ? "Multi-day" : null;
    return <LandingCard key={service.id} anchor={`service-${service.slug}`} addOn={service.type === "ADD_ON"} duration={duration} title={service.name} priceTag={<PriceTag service={service} size={size} body={body} id={`landing-price-${service.id}`} />} arrow={serviceArrow(catalog, size, service, status, phone)} photo={photo}
      action={<button type="button" className="landing-toggle" aria-pressed={!!picked} disabled={!enhanced || !!reason || unavailable} aria-describedby={unavailable ? `landing-price-${service.id}` : undefined} onClick={() => toggle(service, !picked)}>{picked ? <><Check aria-hidden="true" />{websiteText(copy, "landing.services-and-prices.in-estimate")}</> : reason ?? <><Plus aria-hidden="true" />{websiteText(copy, "landing.services-and-prices.add-to-estimate")}</>}</button>}>
      {picked && service.unit === "PANEL" && <label className="landing-panels">{websiteText(copy, "landing.services-and-prices.panels-1-to-20")}<input aria-label={`Panels, 1 to 20, for ${service.name}`} type="number" min="1" max="20" value={picked.quantity} onChange={(e) => { edit(); setLines(lines.map((l) => l.serviceId === service.id ? { ...l, quantity: Math.max(1, Math.min(20, Math.trunc(Number(e.target.value) || 1))) } : l)); }} /></label>}
      {service.description && <p className="landing-card-text">{service.description}</p>}
      {service.inclusions.length > 0 && <details><summary>{websiteText(copy, "landing.services-and-prices.what-s-included")}</summary><ul>{service.inclusions.map((item) => <li key={item}>{item}</li>)}</ul></details>}
      <LandingDetails service={service} />
    </LandingCard>;
  };
  const getEstimate = async () => {
    setError("");
    if (!size) { setError("Choose your vehicle size above."); return; }
    if (bodies && !body) { setError("Choose your body type above."); return; }
    if (!lines.some((l) => catalog.services.some((s) => s.id === l.serviceId && s.type === "BASE"))) { setError("Choose at least one main service above."); return; }
    const sentKey = key, sentRevision = revision.current, vehicle = body ? `${size.name} · ${BODY_TYPE_LABEL[body]}` : size.name;
    setResult(null);
    const controller = new AbortController(); active.current = controller; setBusy(true);
    try {
      const params = new URLSearchParams({ vehicleCategoryId: size.id, lines: lines.map((l) => `${l.serviceId}:${l.quantity}`).join(","), ...(body ? { bodyType: body } : {}) });
      const response = await fetch(`/api/bookings/quote?${params}`, { cache: "no-store", signal: controller.signal });
      const answer = await response.json().catch(() => null) as (QuoteAnswer & { data?: { quote: BookingQuote } });
      if (sentRevision !== revision.current) return;
      if (!response.ok || !answer?.ok) {
        const failure = quoteFailure(response.status, answer, response.headers.get("Retry-After"));
        if (failure.seconds) setRemaining(failure.seconds);
        setError(failure.message); return;
      }
      const q = answer.data!.quote;
      setResult({ key: sentKey, revision: sentRevision, vehicle, quote: { lines: q.lines, totalPriceCentavos: q.totalPriceCentavos, estimatedTotalCentavos: q.estimatedTotalCentavos } });
    } catch { if (!controller.signal.aborted && sentRevision === revision.current) setError(quoteFailure(0, null, null).message); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  };
  const stale = result && (result.key !== key || result.revision !== version);
  const labels = result ? estimateLabels(result.quote.lines.some((l) => l.priceStatus === "FOR_QUOTE"), result.quote.estimatedTotalCentavos) : null;
  const href = booking.href === "/book" ? bookingHref(catalog, size, lines) : booking.href;
  const graphene = catalog.services.filter((s) => s.category === "GRAPHENE" && s.type === "BASE");
  const films = catalog.services.filter((s) => (s.category === "TINT" || s.category === "PPF") && s.type === "BASE");
  // UI/UX F1: only packages whose catalog lists inclusions are compared; an empty list would read as "includes nothing".
  const compared = graphene.filter((s) => s.inclusions.length > 0);
  const inclusions = [...new Set(compared.flatMap((s) => s.inclusions))];
  const shared = inclusions.filter((item) => compared.every((s) => s.inclusions.includes(item)));
  const differences = inclusions.filter((item) => !shared.includes(item));
  const durationFor = (s: ServicePackage) => { if (s.durationLabel) return s.durationLabel; const o = s.offers.find((offer) => offer.vehicleCategoryId === sizeId); return o?.duration.kind === "TIMED" ? `About ${o.duration.minutes} min` : o?.duration.kind === "MULTI_DAY" ? "Multi-day" : null; };
  const included = <><Check aria-hidden="true" /><span className="landing-sr">{websiteText(copy, "landing.services-and-prices.included")}</span></>, notIncluded = <><Minus aria-hidden="true" /><span className="landing-sr">{websiteText(copy, "landing.services-and-prices.not-included")}</span></>;
  const step = (by: number) => { const i = CATEGORIES.indexOf(category as typeof CATEGORIES[number]); chooseTab(CATEGORIES[(i + by + 6) % 6]); focusTab(i + by); };
  return <>
    <section id="services" className="landing-section landing-wrap landing-ground-muted landing-catalog" aria-labelledby="landing-catalog-title">
      <div className="landing-filter-head"><div><p className="landing-eyebrow">{websiteText(copy, "landing.services-and-prices.the-price-list")}</p><h2 id="landing-catalog-title">{websiteText(copy, "landing.services-and-prices.services-and-prices-2")}<span className="landing-gold-dot" aria-hidden="true">.</span></h2></div><p className="landing-muted landing-care-lede">{websiteText(copy, "landing.services-and-prices.choose-your-vehicle-size-to-see")}</p></div>
      {/* P1-90 option P1: the size control sticks under the header while Services is on screen, so "Price depends on size" has its control at hand. */}
      <div className="landing-size-bar">{vehicleFilters("landing")}</div>
      <div className="landing-tab-row"><button className="landing-tab-step" hidden={!enhanced} type="button" aria-label="Previous category" onClick={() => step(-1)}><ChevronLeft aria-hidden="true" /></button><div ref={tabs} className="landing-tabs" role={enhanced ? "tablist" : undefined} aria-label={enhanced ? "Service categories" : undefined}>{CATEGORIES.map((c, i) => <a key={c} id={`tab-${c}`} href={`#services-${c}`} aria-label={LABELS[c]} role={enhanced ? "tab" : undefined} aria-selected={enhanced ? category === c : undefined} aria-controls={enhanced ? `services-${c}` : undefined} tabIndex={enhanced ? category === c ? 0 : -1 : undefined} onClick={(e) => { if (enhanced) { e.preventDefault(); chooseTab(c); } }} onKeyDown={(e) => { if (!enhanced) return; if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); focusTab(i + (e.key === "ArrowRight" ? 1 : -1)); } if (e.key === "Home" || e.key === "End") { e.preventDefault(); focusTab(e.key === "Home" ? 0 : 5); } if (e.key === " ") { e.preventDefault(); chooseTab(c); } }}>{LABELS[c]}</a>)}</div><button className="landing-tab-step" hidden={!enhanced} type="button" aria-label="Next category" onClick={() => step(1)}><ChevronRight aria-hidden="true" /></button></div>
      {CATEGORIES.map((c) => {
        const photographed: ReactElement[] = [];
        const compact: ReactElement[] = [];
        for (const service of catalog.services.filter((s) => s.category === c)) {
          const photo = servicePhoto(service); // an admin-uploaded cover (20261130000000) also makes a photographed card
          (photo ? photographed : compact).push(card(service, photo));
        }
        return <div key={c} id={`services-${c}`} className="landing-panel" role={enhanced ? "tabpanel" : undefined} aria-labelledby={enhanced ? `tab-${c}` : undefined} hidden={enhanced && category !== c}>
          <h3 className="landing-sr">{LABELS[c]}</h3>
          {photographed.length > 0 && <div className="landing-grid">{photographed}</div>}
          {compact.length > 0 && <div className="landing-rate-list">{compact}</div>}
          {photographed.length + compact.length === 0 && <p>{websiteText(copy, "landing.services-and-prices.contact-us-for-options-in-this")}</p>}
        </div>;
      })}
      <div className="landing-catalog-footer"><p className="landing-muted landing-small">{websiteText(copy, "landing.services-and-prices.the-shop-confirms-inspection-prices-after")}</p><a className="landing-text-link" href="#estimate">{websiteText(copy, "landing.services-and-prices.view-estimate")}{lines.length > 0 && ` (${lines.length})`}<ArrowDown aria-hidden="true" /></a></div>
    </section>
    <section id="estimate" className="landing-section landing-wrap landing-ground-muted landing-estimate-section"><div className="landing-card landing-estimate"><div><h2>{websiteText(copy, "landing.estimate.build-your-estimate")}</h2><p className="landing-muted">{websiteText(copy, "landing.estimate.see-a-breakdown-of-your-selected")}</p><p className="landing-estimate-selection">{lines.length}{" " + websiteText(copy, "landing.estimate.of") + " "}{MAX_SELECTION_LINES}{" " + websiteText(copy, "landing.estimate.selected")}{size ? ` · ${size.name}` : ""}{body ? ` · ${BODY_TYPE_LABEL[body]}` : ""}</p>{note && <p role="status">{note}</p>}
      <button className="landing-pill landing-solid" type="button" disabled={!enhanced || busy || remaining > 0} onClick={getEstimate}>{busy ? "Getting estimate…" : remaining > 0 ? `Try again in ${remaining}s` : "Get estimate"}</button><noscript><p>{websiteText(copy, "landing.estimate.the-estimate-needs-javascript-prices-and")}</p></noscript>{error && <p className="landing-error" role="alert"><CircleAlert aria-hidden="true" /><span>{error} <a href={`tel:${phone}`}>{websiteText(copy, "landing.estimate.call") + " "}{brandConfig.displayPhone}</a></span></p>}</div>
      <div id="landing-estimate-result" className="landing-estimate-result" aria-live="polite" aria-atomic="true">{result && labels ? <>{stale && <p className="landing-stale">{websiteText(copy, "landing.estimate.out-of-date-get-a-new")}</p>}<h3>{stale ? "Previous estimate" : "Your estimate"}</h3><p className="landing-small landing-muted">{websiteText(copy, "landing.estimate.for") + " "}{result.vehicle}</p><ul>{result.quote.lines.map((l) => <li key={l.serviceId}><span>{l.name}{l.quantity > 1 ? ` × ${l.quantity}` : ""}</span><span>{l.priceStatus === "PRICED" ? money(l.subtotalCentavos!) : l.referenceUnitPriceCentavos === null ? "Price on inspection" : `Price on inspection · about ${money(l.referenceUnitPriceCentavos)}${l.unit === "PANEL" ? ` per panel × ${l.quantity}` : ""}`}</span></li>)}</ul><p className="landing-total">{labels.subtotal}<strong>{money(result.quote.totalPriceCentavos)}</strong></p>{labels.estimate && <p className="landing-total">{websiteText(copy, "landing.estimate.estimated-total-incl-inspection-items")}<strong>{labels.estimate}</strong></p>}<p className="landing-small landing-muted">{websiteText(copy, "landing.estimate.from-the-current-price-list-this")}</p><div className="landing-actions"><a className="landing-pill landing-gold" href={stale ? booking.href : href}>{booking.label}</a><a href={messenger}>{websiteText(copy, "landing.estimate.message-us-about-this-estimate")}</a></div></> : <><h3>{websiteText(copy, "landing.estimate.your-estimate-shows-here")}</h3><p className="landing-muted">{websiteText(copy, "landing.estimate.fixed-prices-and-inspection-items-are")}</p></>}</div>
    </div></section>
    <section id="coatings" className="landing-coatings">
      <CoatingsBleed copy={copy} />
      <div className="landing-wrap landing-compare">
        {/* LE 2026-11-21: one spec sheet (Porsche model compare): labels in the first column, a column per package, and
            the shared items and differences line up under each package. --n sets the package columns. */}
        {compared.length >= 2 && <div className="landing-compare-sheet" style={{ "--n": compared.length } as CSSProperties}>
          <div id="graphene-comparison" className="landing-compare-head">
            <p className="landing-eyebrow">{websiteText(copy, "landing.coatings.graphene-coating")}</p>
            <h3>{websiteText(copy, "landing.coatings.compare-graphene-packages")}</h3>
            {vehicleFilters("landing-compare")}
          </div>
          <div className="landing-compare-packages">{compared.map((s) => {
            const action = serviceArrow(catalog, size, s, status, phone);
            const photo = servicePhoto(s);
            const duration = durationFor(s);
            return <article className="landing-compare-package" key={s.id}>
              <div className="landing-compare-poster">
                {photo && <div className={photo.contain ? "landing-compare-photo landing-compare-photo-contain" : "landing-compare-photo"}>
                  <Image src={photo.src} alt={photo.alt} width={1600} height={1200} sizes="(max-width: 580px) 100vw, (max-width: 950px) 50vw, 33vw" style={photo.position ? { objectPosition: photo.position } : undefined} />
                </div>}
                <h4>{s.name}</h4>
              </div>
              <div className="landing-compare-rate" aria-live="polite">
                <PriceTag service={s} size={size} body={body} />
                {duration && <p className="landing-small landing-muted">{duration}</p>}
              </div>
              <a className="landing-text-link" href={action.href}>{action.label}<ArrowUpRight aria-hidden="true" /></a>
            </article>;
          })}</div>
          {shared.length > 0 && <div className="landing-compare-shared">
            <h4>{websiteText(copy, "landing.coatings.included-in-every-package")}</h4>
            <ul className="landing-check-list">{shared.map((item) => <li key={item}><Check aria-hidden="true" />{item}</li>)}</ul>
          </div>}
          {differences.length > 0 && <div className="landing-compare-scroll" role="region" aria-label="Package differences" tabIndex={0}><table className="landing-compare-table">
            <caption>{websiteText(copy, "landing.coatings.package-differences")}</caption>
            <thead><tr><td />{compared.map((s) => <th scope="col" key={s.id}>{s.name}</th>)}</tr></thead>
            <tbody>{differences.map((item) => <tr key={item}><th scope="row">{item}</th>{compared.map((s) => <td key={s.id}>{s.inclusions.includes(item) ? included : notIncluded}</td>)}</tr>)}</tbody>
          </table></div>}
        </div>}
        {films.length > 0 && <div className="landing-compare-films"><h3>{websiteText(copy, "landing.coatings.window-tint-and-paint-protection-film")}</h3><ul className="landing-chip-list">{films.map((s) => <li className="landing-chip" key={s.id}>{s.name}</li>)}</ul></div>}
        <p className="landing-compare-ask"><a className="landing-text-link" href={messenger}>{websiteText(copy, "landing.coatings.ask-about-coatings-on-messenger")}<ArrowUpRight aria-hidden="true" /></a></p>
      </div>
    </section>
  </>;
}

// Shared with the no-catalog fallback so the scene and its copy are present before animation mounts.
// The no-catalog fallback passes `messenger` so its only action sits in the scene instead of a near-empty block below.
export function CoatingsBleed({ copy, messenger }: { copy?: WebsiteCopy; messenger?: string } = {}) {
  const photo = pagePhoto("landing.coatings");
  return <div className="landing-bleed">
    <div className="landing-bleed-media"><Image src={photo.src} alt={photo.alt} width={1600} height={1200} sizes="100vw" /></div>
    <div className="landing-wrap landing-bleed-copy">
      <h2 aria-label="Coatings and films">
        <span className="landing-bleed-line" aria-hidden="true"><span className="landing-bleed-text">{websiteText(copy, "landing.coatings.coatings")}</span></span>{" "}
        <span className="landing-bleed-line" aria-hidden="true"><span className="landing-bleed-text">{websiteText(copy, "landing.coatings.and-films")}<span className="landing-gold-dot">.</span></span></span>
      </h2>
      <p>{websiteText(copy, "landing.coatings.ask-us-which-coating-or-film")}</p>
      {messenger && <a className="landing-text-link landing-bleed-link" href={messenger}>{websiteText(copy, "landing.coatings.ask-about-coatings-on-messenger-2")}<ArrowUpRight aria-hidden="true" /></a>}
    </div>
  </div>;
}
