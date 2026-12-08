import test from "node:test";
import assert from "node:assert/strict";
import { money, servicePrice, bookingHref, pruneSelection, estimateLabels, selectionKey, quoteFailure, bookingAction, serviceArrow } from "./landing-model";
import type { BookingCatalog, ServicePackage, VehicleCategory } from "@/types/catalog-contracts";
const size = { id: "size", code: "S", name: "Small" } as VehicleCategory;
const service = { id: "wash", slug: "wash", name: "Wash", type: "BASE", unit: "VEHICLE", offers: [{ vehicleCategoryId: "size", onlineBooking: "PRICED", state: "OFFERED", unitPriceCentavos: 123450, pickupPriceCentavos: 150000, duration: { kind: "TIMED", minutes: 30 } }] } as ServicePackage;
const catalog = { services: [service, { ...service, id: "extra", type: "ADD_ON" }], addOnCompatibility: [{ baseServiceId: "wash", addOnServiceId: "extra" }] } as BookingCatalog;
test("money retains centavos, unknown prices never become zero", () => {
  assert.equal(money(123450), "₱1,234.50"); assert.equal(money(123400), "₱1,234");
  assert.equal(servicePrice(service, size, undefined), "₱1,234.50");
  assert.equal(servicePrice({ ...service, offers: [] }, size), "Not offered for this size");
  assert.equal(servicePrice({ ...service, offers: [{ ...service.offers[0], onlineBooking: "FOR_QUOTE", state: "UNCONFIRMED", unitPriceCentavos: null }] } as ServicePackage, size), "Ask for a price");
});
test("deep links require precisely one priced BASE VEHICLE line, quantity one and small size", () => {
  const lines = [{ serviceId: "wash", quantity: 1 }];
  assert.equal(bookingHref(catalog, size, lines), "/book?service=wash&vehicle=S");
  for (const changed of [[], [...lines, { serviceId: "extra", quantity: 1 }], [{ serviceId: "wash", quantity: 2 }]]) assert.equal(bookingHref(catalog, size, changed), "/book");
  assert.equal(bookingHref({ ...catalog, services: [{ ...service, unit: "PANEL" }] }, size, lines), "/book");
});
test("a size the link cannot preset still carries the service; the booking page asks for the size (and body type)", () => {
  const lines = [{ serviceId: "wash", quantity: 1 }];
  const withOffer = (onlineBooking: string) => ({ ...catalog, services: [{ ...service, offers: [{ ...service.offers[0], onlineBooking }] }] } as BookingCatalog);
  assert.equal(bookingHref(catalog, { ...size, code: "L" }, lines), "/book?service=wash");
  assert.equal(bookingHref(withOffer("FOR_QUOTE"), size, lines), "/book?service=wash");
  // Not bookable online for the chosen size: plain /book, as the card already says so.
  assert.equal(bookingHref(withOffer("UNAVAILABLE"), size, lines), "/book");
  assert.equal(bookingHref(catalog, { ...size, id: "other" }, lines), "/book");
});
test("with no size chosen, a priced main service still carries into booking; the customer picks the size there", () => {
  const lines = [{ serviceId: "wash", quantity: 1 }];
  assert.equal(bookingHref(catalog, undefined, lines), "/book?service=wash");
  // Price-on-inspection services book online too (as the wizard allows); an add-on alone or a service closed to online booking does not.
  assert.equal(bookingHref({ ...catalog, services: [{ ...service, offers: [{ ...service.offers[0], onlineBooking: "FOR_QUOTE" }] }] } as BookingCatalog, undefined, lines), "/book?service=wash");
  assert.equal(bookingHref(catalog, undefined, [{ serviceId: "extra", quantity: 1 }]), "/book");
  assert.equal(bookingHref({ ...catalog, services: [{ ...service, offers: [{ ...service.offers[0], onlineBooking: "UNAVAILABLE" }] }] } as BookingCatalog, undefined, lines), "/book");
  assert.equal(bookingHref({ ...catalog, services: [{ ...service, slug: "a b&c" }] }, undefined, lines), "/book?service=a%20b%26c");
});
test("orphan add-ons are removed; compatible add-ons stay; selection identity changes on every value", () => {
  assert.deepEqual(pruneSelection(catalog, [{ serviceId: "extra", quantity: 1 }]), []);
  assert.equal(pruneSelection(catalog, [{ serviceId: "wash", quantity: 1 }, { serviceId: "extra", quantity: 1 }]).length, 2);
  assert.notEqual(selectionKey("size", undefined, [{ serviceId: "wash", quantity: 1 }]), selectionKey("size", "PICKUP", [{ serviceId: "wash", quantity: 1 }]));
});
test("mixed quotes label known subtotal and null estimate explicitly", () => {
  assert.deepEqual(estimateLabels(false, null), { subtotal: "Total", estimate: null });
  assert.deepEqual(estimateLabels(true, null), { subtotal: "Known-price subtotal", estimate: "Unknown until inspection" });
  assert.equal(estimateLabels(true, 123450).estimate, "₱1,234.50");
});
test("quote failures map to fixed public messages; a non-JSON body never shows parser text", () => {
  assert.deepEqual(quoteFailure(429, { error: { retryAfterSeconds: 7 } }, null), { message: "Too many estimates right now. Try again in 7 seconds.", seconds: 7 });
  assert.equal(quoteFailure(429, null, "30").seconds, 30);
  assert.equal(quoteFailure(409, { error: { code: "CATALOG_UPDATED" } }, null).message, "Prices just changed. Get a new estimate.");
  for (const [status, answer] of [[503, { error: { code: "ONLINE_BOOKING_UNAVAILABLE", message: "x" } }], [502, null], [200, null]] as const) assert.deepEqual(quoteFailure(status, answer, null), { message: "Prices are unavailable right now." });
  assert.equal(quoteFailure(400, { error: { message: "Choose a size." } }, null).message, "Choose a size.");
  assert.equal(quoteFailure(400, { error: {} }, null).message, "Could not get an estimate. Try again later.");
  for (const status of [400, 409, 429, 500, 502, 503]) assert.doesNotMatch(quoteFailure(status, null, null).message, /call the shop|unexpected token|json/i);
});
test("every booking state gives one label and target, on pills and per-service arrows", () => {
  assert.deepEqual(bookingAction(), { label: "Book now", href: "/book" });
  assert.deepEqual(serviceArrow(catalog, size, service, "OPEN", "+630"), { label: "Book Wash", href: "/book?service=wash&vehicle=S" });
  assert.deepEqual(serviceArrow(catalog, undefined, service, "OPEN", "+630"), { label: "Book Wash", href: "/book?service=wash" });
  assert.deepEqual(serviceArrow(catalog, { ...size, code: "XL" }, service, "OPEN", "+630"), { label: "Book Wash", href: "/book?service=wash" });
  assert.deepEqual(serviceArrow(catalog, size, service, "PAUSED", "+630"), { label: "Call to book Wash", href: "tel:+630" });
  assert.deepEqual(serviceArrow(catalog, size, service, "UNKNOWN", "+630"), { label: "Book Wash", href: "/book?service=wash&vehicle=S" });
});

test("CEO rule A (P1-89): with no size chosen, a price that differs by size reads 'Price depends on size'; one price keeps 'from'", () => {
  const offer = (vehicleCategoryId: string, unitPriceCentavos: number | null, state = "OFFERED", onlineBooking = "PRICED") => ({ vehicleCategoryId, onlineBooking, state, unitPriceCentavos, duration: { kind: "TIMED", minutes: 60 } });
  const priced = (...offers: ReturnType<typeof offer>[]) => ({ ...service, offers }) as unknown as ServicePackage;
  // Canonical Eclipse: motorcycle unconfirmed, car sizes priced differently.
  assert.equal(servicePrice(priced(offer("MOTOR", null, "UNCONFIRMED", "FOR_QUOTE"), offer("S", 1170000), offer("M", 1215000))), "Price depends on size");
  // Live Eclipse report: a ₱2,000 motorcycle offer next to car prices must not read "from ₱2,000".
  assert.equal(servicePrice(priced(offer("MOTOR", 200000), offer("S", 1170000))), "Price depends on size");
  // One price for every size, or one priced size: unchanged.
  assert.equal(servicePrice(priced(offer("S", 30000), offer("M", 30000), offer("L", 30000))), "from ₱300");
  assert.equal(servicePrice(priced(offer("MOTOR", 200000), offer("S", null, "UNCONFIRMED", "FOR_QUOTE"))), "from ₱2,000");
  // A pickup surcharge is a body variant inside one size, not a size difference: unchanged.
  assert.equal(servicePrice(service), "from ₱1,234.50");
  // Inspection only: unchanged.
  assert.equal(servicePrice(priced(offer("S", 1000, "OFFERED", "FOR_QUOTE"))), "Price on inspection");
  // After a size is chosen the exact price shows, unchanged.
  assert.equal(servicePrice(priced(offer("MOTOR", 200000), offer("S", 1170000)), { id: "S", code: "S", name: "Small" } as VehicleCategory), "₱11,700");
});

test("LuxAuto lifecycle keeps motion desktop-only and cleans up smooth scrolling on preference changes/unmount", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const lifecycle = (require("node:fs") as typeof import("node:fs")).readFileSync("src/components/landing/landing-lifecycle.tsx", "utf8");
  assert.match(lifecycle, /\(min-width: 768px\) and \(prefers-reduced-motion: no-preference\)/);
  assert.match(lifecycle, /gsap\.ticker\.remove\(tick\); lenis\.destroy\(\)/);
  assert.match(lifecycle, /media\.revert\(\)/);
  assert.doesNotMatch(lifecycle, /pin:\s*true|document\.body\.style\.overflow/);
  // Lenis scrolls by script, which ignores overflow:hidden: an open View details dialog must keep the wheel (20261130000000).
  assert.match(lifecycle, /prevent: \(node\) => !!node\.closest\("[^"]*\bdialog\b[^"]*"\)/);
});

test("LuxAuto closing band uses document flow on every screen and never reintroduces doors or sticky traps", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const css = (require("node:fs") as typeof import("node:fs")).readFileSync("src/components/landing/landing.css", "utf8").replace(/\s+/g, "");
  assert.match(css, /\.landing-band\{position:relative/);
  assert.match(css, /\.landing-band-stage\{position:relative/);
  assert.doesNotMatch(css, /\.landing-band[^{}]*\{[^}]*position:sticky|\.landing-door/);
  assert.doesNotMatch(css, /\.landing-band\{[^}]*height:(150|200)vh/);
});
