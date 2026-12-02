"use client";
import { useRef } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { revealHeading } from "./landing-text-choreography";
import "lenis/dist/lenis.css";
gsap.registerPlugin(useGSAP, ScrollTrigger);

// The /services pages move like the landing (landing-lifecycle), with its values: the hero photo settles and the title
// rises, section headings reveal word by word, the About photo pulls back, card photos wipe up out of black, cards and
// price rows ease in, and on desktop Lenis smooth scrolling, the hero parallax, the gallery drift and the gold
// progress bar. Reduced motion gets none of it, and
// every start state is set here, so without JavaScript the page is complete.
export function ServicePagesMotion() {
  const marker = useRef<HTMLSpanElement>(null);
  useGSAP(() => {
    const root = marker.current?.closest<HTMLElement>("[data-landing-preview]");
    if (!root) return;
    const media = gsap.matchMedia();
    // Keyboard users never wait for an entrance: focus inside finishes it.
    const finishOnFocus = (area: Element | null, tween: gsap.core.Animation) => {
      const done = () => { tween.progress(1); };
      area?.addEventListener("focusin", done);
      return () => area?.removeEventListener("focusin", done);
    };
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const restores: (() => void)[] = [];
      // The landing hero's opening, with its values: the frame settles from 1.07 while the title lines rise.
      const hero = root.querySelector(".lsp-hero");
      if (hero) {
        const opening = gsap.timeline({ defaults: { ease: "power4.out" } });
        const frame = hero.querySelector(".landing-video-frame");
        if (frame) opening.fromTo(frame, { scale: 1.07 }, { scale: 1, duration: .98 }, 0);
        opening.fromTo(hero.querySelectorAll(".landing-hero-line > span"), { yPercent: 84 }, { yPercent: 0, duration: .61, stagger: .08 }, .16)
          .fromTo(hero.querySelectorAll(".lsp-crumbs, .landing-hero-bar, .landing-scroll-cue"), { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: .5, stagger: .06, ease: "power3.out" }, .34);
        restores.push(finishOnFocus(hero, opening));
      }
      // The landing About photo pulls back as the frame scrolls in, and the copy rises (its values).
      const aboutFrame = root.querySelector(".landing-about-frame");
      const aboutPhoto = aboutFrame?.querySelector("img");
      if (aboutPhoto) gsap.fromTo(aboutPhoto, { scale: 1.13, yPercent: 3 }, { scale: 1, yPercent: 0, ease: "none", scrollTrigger: { trigger: aboutFrame, start: "top 94%", end: "top 30%", scrub: .45 } });
      // Photos open like the landing's service panels: a wipe up out of black while the shot settles from 1.22.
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
      const focusFrame = (event: FocusEvent) => { const card = (event.target as Element).closest(".landing-service-card"); const frame = card?.querySelector<HTMLElement>(".landing-photo"); if (frame) open([frame], true); };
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
    const headings = (desktop: boolean) => {
      const restores = [...root.querySelectorAll<HTMLElement>("main .landing-section h2, .landing-about h2")].map((heading) => revealHeading(heading, desktop));
      return () => restores.reverse().forEach((restore) => restore());
    };
    media.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      const restoreHeadings = headings(true);
      const lenis = new Lenis({ duration: .85, smoothWheel: true, syncTouch: false, autoRaf: false, prevent: (node) => !!node.closest(".landing-menu, dialog, select") });
      const tick = (seconds: number) => lenis.raf(seconds * 1000);
      lenis.on("scroll", ScrollTrigger.update); gsap.ticker.add(tick);
      const hero = root.querySelector(".lsp-hero");
      const footage = hero?.querySelector(".landing-hero-photo");
      if (footage) gsap.to(footage, { yPercent: 7, scale: 1.07, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: .45 } });
      // The landing gallery's drift: the second photo of each pair rises past the first.
      root.querySelectorAll(".landing-gallery-grid figure").forEach((frame, i) => gsap.fromTo(frame, { y: i % 2 ? 100 : 0 }, { y: i % 2 ? -50 : 30, ease: "none", scrollTrigger: { trigger: frame.parentElement, start: "top bottom", end: "bottom top", scrub: .7 } }));
      const progress = root.querySelector(".landing-progress");
      if (progress) gsap.fromTo(progress, { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger: { trigger: root, start: "top top", end: "bottom bottom", scrub: true } });
      // The category jump links and the scroll cue glide like the rest of the scroll.
      const jump = (event: MouseEvent) => {
        const link = (event.target as Element).closest<HTMLAnchorElement>(".lsp-jump a, .landing-scroll-cue");
        const target = link && document.querySelector<HTMLElement>(link.hash);
        if (!link || !target || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        lenis.scrollTo(target, { duration: .95, offset: -96, onComplete: () => { history.pushState(null, "", link.hash); } });
      };
      root.addEventListener("click", jump);
      const settle = () => lenis.scrollTo(window.scrollY, { immediate: true, force: true });
      root.addEventListener("focusin", settle); window.addEventListener("hashchange", settle);
      return () => { root.removeEventListener("click", jump); root.removeEventListener("focusin", settle); window.removeEventListener("hashchange", settle); gsap.ticker.remove(tick); lenis.destroy(); restoreHeadings(); };
    });
    media.add("(max-width: 767px) and (prefers-reduced-motion: no-preference)", () => headings(false));
    let live = true, scheduled = 0;
    document.fonts.ready.then(() => { if (live) ScrollTrigger.refresh(); });
    const watch = new ResizeObserver(() => { cancelAnimationFrame(scheduled); scheduled = requestAnimationFrame(() => ScrollTrigger.refresh()); });
    const main = root.querySelector("main"); if (main) watch.observe(main);
    return () => { live = false; cancelAnimationFrame(scheduled); watch.disconnect(); media.revert(); };
  }, { scope: marker });
  return <span ref={marker} hidden />;
}
