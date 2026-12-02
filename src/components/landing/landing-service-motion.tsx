"use client";
import { useRef } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { revealHeading } from "./landing-text-choreography";
import { mountCareScene } from "./landing-work-scene";
import "lenis/dist/lenis.css";
gsap.registerPlugin(useGSAP, ScrollTrigger);

const MOTION = "(prefers-reduced-motion: no-preference)";
// The pinned scenes need room: a desktop-sized window, as for the landing's workshop stage.
const SCENES = `(min-width: 1024px) and (min-height: 700px) and ${MOTION}`;
// Desktop and tablet widths without the pinned scenes get the landing's lighter drift instead.
const DRIFT = `(min-width: 768px) and (max-width: 1023px) and ${MOTION}, (min-width: 1024px) and (max-height: 699px) and ${MOTION}`;

// The /services pages move like the landing (landing-lifecycle), with its values, plus three pinned desktop scenes:
// the cinematic hero (the cover shrinks into a frame while the title spreads), the workshop stage for the included
// steps (the landing's own mountCareScene) and the sideways gallery. Reduced motion gets none of it, and every start
// state is set here, so without JavaScript the page is complete.
export function ServicePagesMotion() {
  const marker = useRef<HTMLSpanElement>(null);
  useGSAP(() => {
    const root = marker.current?.closest<HTMLElement>("[data-landing-preview]");
    if (!root) return;
    const media = gsap.matchMedia();
    const hero = root.querySelector<HTMLElement>(".lsp-hero");
    // Keyboard users never wait for an entrance: focus inside finishes it.
    const finishOnFocus = (area: Element | null, tween: gsap.core.Animation) => {
      const done = () => { tween.progress(1); };
      area?.addEventListener("focusin", done);
      return () => area?.removeEventListener("focusin", done);
    };

    media.add(MOTION, () => {
      const restores: (() => void)[] = [];
      // The landing hero's opening, with its values: the frame settles from 1.07 while the title lines rise.
      if (hero) {
        const opening = gsap.timeline({ defaults: { ease: "power4.out" } });
        const frame = hero.querySelector(".landing-video-frame");
        if (frame) opening.fromTo(frame, { scale: 1.07 }, { scale: 1, duration: .98 }, 0);
        opening.fromTo(hero.querySelectorAll(".landing-hero-line > span"), { yPercent: 84 }, { yPercent: 0, duration: .61, stagger: .08 }, .16)
          .fromTo(hero.querySelectorAll(".lsp-crumbs, .landing-hero-bar, .landing-scroll-cue"), { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: .5, stagger: .06, ease: "power3.out" }, .34);
        restores.push(finishOnFocus(hero, opening));
      }
      // The landing About photo pulls back as the frame scrolls in.
      const aboutFrame = root.querySelector(".landing-about-frame");
      const aboutPhoto = aboutFrame?.querySelector("img");
      if (aboutPhoto) gsap.fromTo(aboutPhoto, { scale: 1.13, yPercent: 3 }, { scale: 1, yPercent: 0, ease: "none", scrollTrigger: { trigger: aboutFrame, start: "top 94%", end: "top 30%", scrub: .45 } });
      // Card photos open like the landing's service panels: a wipe up out of black while the shot settles from 1.22.
      const frames = gsap.utils.toArray<HTMLElement>(root.querySelectorAll("main .landing-photo"));
      const shot = (frame: HTMLElement) => frame.querySelector("img");
      frames.forEach((frame) => { gsap.set(frame, { clipPath: "inset(100% 0 0 0)" }); gsap.set(shot(frame), { scale: 1.22 }); });
      const open = (batch: HTMLElement[], instant = false) => batch.forEach((frame, i) => {
        if (instant) { gsap.killTweensOf([frame, shot(frame)]); gsap.set([frame, shot(frame)], { clearProps: "clipPath,transform" }); return; }
        gsap.timeline({ delay: i * .16, onComplete: () => { gsap.set([frame, shot(frame)], { clearProps: "clipPath,transform" }); } })
          .to(frame, { clipPath: "inset(0% 0 0 0)", duration: 1.2, ease: "power4.inOut" }, 0)
          .to(shot(frame), { scale: 1, duration: 1.9, ease: "power3.out" }, 0);
      });
      const framed = ScrollTrigger.batch(frames, { start: "top 88%", once: true, onEnter: (batch) => open(batch as HTMLElement[]) });
      const focusFrame = (event: FocusEvent) => { const frame = (event.target as Element).closest(".landing-service-card")?.querySelector<HTMLElement>(".landing-photo"); if (frame) open([frame], true); };
      root.addEventListener("focusin", focusFrame);
      restores.push(() => { root.removeEventListener("focusin", focusFrame); framed.forEach((t) => t.kill()); });
      // Cards, price rows, the About copy, spec lines and chips ease in (the landing's compare sheet values).
      const items = gsap.utils.toArray<HTMLElement>(root.querySelectorAll("main .landing-service-card, .lsp-price-list li, .landing-about-copy > p, .landing-about-copy > a, .landing-about-facts > div, .lsp-included li, .lsp-chips li, .lsp-jump li"));
      gsap.set(items, { y: 24, opacity: .35 });
      const eased = ScrollTrigger.batch(items, { start: "top 90%", once: true, onEnter: (batch) => gsap.to(batch, { y: 0, opacity: 1, duration: .55, stagger: .06, ease: "power3.out", overwrite: true }) });
      const focusItem = (event: FocusEvent) => { const item = items.find((el) => el.contains(event.target as Node)); if (item) gsap.to(item, { y: 0, opacity: 1, duration: 0, overwrite: true }); };
      root.addEventListener("focusin", focusItem);
      restores.push(() => { root.removeEventListener("focusin", focusItem); eased.forEach((t) => t.kill()); });
      return () => restores.reverse().forEach((restore) => restore());
    });

    // Section headings rise word by word (the landing's own reveal). The workshop stage keeps its own titles.
    const headings = (desktop: boolean) => {
      const restores = [...root.querySelectorAll<HTMLElement>("main .landing-section:not(.landing-stage) h2, .landing-about h2")].map((heading) => revealHeading(heading, desktop));
      return () => restores.reverse().forEach((restore) => restore());
    };
    media.add(`(max-width: 767px) and ${MOTION}`, () => headings(false));

    media.add(`(min-width: 768px) and ${MOTION}`, () => {
      const restoreHeadings = headings(true);
      const lenis = new Lenis({ duration: .85, smoothWheel: true, syncTouch: false, autoRaf: false, prevent: (node) => !!node.closest(".landing-menu, dialog, select") });
      const tick = (seconds: number) => lenis.raf(seconds * 1000);
      lenis.on("scroll", ScrollTrigger.update); gsap.ticker.add(tick);
      const progress = root.querySelector(".landing-progress");
      if (progress) gsap.fromTo(progress, { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger: { trigger: root, start: "top top", end: "bottom bottom", scrub: true } });
      // The category jump links and the scroll cue glide like the rest of the scroll.
      const jump = (event: MouseEvent) => {
        const link = (event.target as Element).closest<HTMLAnchorElement>(".lsp-jump a, .landing-scroll-cue");
        const target = link && document.querySelector<HTMLElement>(link.hash);
        if (!link || !target || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        lenis.scrollTo(target, { duration: 1.1, offset: -96, onComplete: () => { history.pushState(null, "", link.hash); } });
      };
      root.addEventListener("click", jump);
      const settle = () => lenis.scrollTo(window.scrollY, { immediate: true, force: true });
      root.addEventListener("focusin", settle); window.addEventListener("hashchange", settle);
      return () => { root.removeEventListener("click", jump); root.removeEventListener("focusin", settle); window.removeEventListener("hashchange", settle); gsap.ticker.remove(tick); lenis.destroy(); restoreHeadings(); };
    });

    // Tablet widths and short desktop windows: the landing's hero parallax and gallery drift.
    media.add(DRIFT, () => {
      const footage = hero?.querySelector(".landing-hero-photo");
      if (footage) gsap.to(footage, { yPercent: 7, scale: 1.07, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: .45 } });
      root.querySelectorAll(".landing-gallery-grid figure").forEach((frame, i) => gsap.fromTo(frame, { y: i % 2 ? 100 : 0 }, { y: i % 2 ? -50 : 30, ease: "none", scrollTrigger: { trigger: frame.parentElement, start: "top bottom", end: "bottom top", scrub: .7 } }));
    });

    media.add(SCENES, () => {
      const restores: (() => void)[] = [];
      // 1. Cinematic hero: the hero pins while the cover shrinks from full bleed into a framed picture, the title's
      //    words spread apart, the tracked line opens up and fades, and the price rises in above Book.
      const art = hero?.querySelector<HTMLElement>(".landing-hero-art");
      if (hero && art) {
        hero.classList.add("is-cinematic");
        const cover = art.querySelector("img");
        const words = gsap.utils.toArray<HTMLElement>(hero.querySelectorAll(".lsp-word"));
        const facts = hero.querySelector(".lsp-hero-facts");
        const fading = [...hero.querySelectorAll<HTMLElement>(".landing-hero-sub > span, .lsp-crumbs, .landing-scroll-cue")];
        const film = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: hero, start: "top top", end: "bottom bottom", scrub: .5, invalidateOnRefresh: true } });
        film.fromTo(art, { clipPath: "inset(0% 0% 0% 0% round 0px)" }, { clipPath: "inset(9% 18% 38% 18% round 6px)", duration: 1, ease: "power2.inOut" }, 0)
          .fromTo(words, { x: 0 }, { x: (i: number) => `${i * 3.2}vw`, duration: 1, ease: "power2.inOut" }, 0)
          .fromTo(hero.querySelectorAll(".landing-hero-sub > span"), { letterSpacing: ".22em", opacity: 1 }, { letterSpacing: ".6em", opacity: 0, duration: .5 }, .1)
          .fromTo(hero.querySelectorAll(".lsp-crumbs, .landing-scroll-cue"), { opacity: 1 }, { opacity: 0, duration: .3 }, 0);
        if (cover) film.fromTo(cover, { scale: 1.16 }, { scale: 1, duration: 1 }, 0);
        if (facts) film.fromTo(facts, { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: .35, ease: "power3.out" }, .62);
        // Focus on the booking bar shows the finished frame.
        restores.push(finishOnFocus(hero.querySelector(".landing-hero-bar"), film));
        restores.push(() => { film.scrollTrigger?.kill(); film.kill(); gsap.set([art, ...words, ...fading, ...(cover ? [cover] : []), ...(facts ? [facts] : [])], { clearProps: "all" }); hero.classList.remove("is-cinematic"); });
      }
      // 2. The included steps: the landing's workshop stage, cut for cut.
      const stage = root.querySelector<HTMLElement>(".lsp-steps");
      const stopStage = stage ? mountCareScene(stage) : undefined;
      if (stopStage) restores.push(stopStage);
      // 3. The gallery pins and slides sideways, a counter keeping count; each photo eases in from 1.12 as it travels.
      const gallery = root.querySelector<HTMLElement>(".lsp-gallery");
      const track = gallery?.querySelector<HTMLElement>(".landing-gallery-grid");
      const viewport = gallery?.querySelector<HTMLElement>(".lsp-slide-viewport");
      const figures = track ? gsap.utils.toArray<HTMLElement>(track.querySelectorAll("figure")) : [];
      if (gallery && track && viewport && figures.length >= 2) {
        gallery.classList.add("is-slide");
        const counter = gallery.querySelector("[data-slide]");
        const distance = () => Math.max(0, track.scrollWidth - viewport.clientWidth + parseFloat(getComputedStyle(viewport).paddingLeft) * 2);
        const slide = gsap.to(track, {
          x: () => -distance(), ease: "none",
          scrollTrigger: {
            trigger: gallery, start: "top top", end: "bottom bottom", scrub: .6, invalidateOnRefresh: true,
            onUpdate: (self) => { if (counter) counter.textContent = String(Math.round(self.progress * (figures.length - 1)) + 1).padStart(2, "0"); },
          },
        });
        const photos = figures.flatMap((figure) => figure.querySelector("img") ?? []);
        const zoom = gsap.fromTo(photos, { scale: 1.12 }, { scale: 1, ease: "none", stagger: .4, scrollTrigger: { trigger: gallery, start: "top bottom", end: "bottom bottom", scrub: .6 } });
        restores.push(() => { slide.scrollTrigger?.kill(); slide.kill(); zoom.scrollTrigger?.kill(); zoom.kill(); gsap.set([track, ...photos], { clearProps: "transform" }); gallery.classList.remove("is-slide"); if (counter) counter.textContent = "01"; });
      }
      ScrollTrigger.refresh();
      return () => restores.reverse().forEach((restore) => restore());
    });

    let live = true, scheduled = 0;
    document.fonts.ready.then(() => { if (live) ScrollTrigger.refresh(); });
    const watch = new ResizeObserver(() => { cancelAnimationFrame(scheduled); scheduled = requestAnimationFrame(() => ScrollTrigger.refresh()); });
    const main = root.querySelector("main"); if (main) watch.observe(main);
    return () => { live = false; cancelAnimationFrame(scheduled); watch.disconnect(); media.revert(); };
  }, { scope: marker });
  return <span ref={marker} hidden />;
}
