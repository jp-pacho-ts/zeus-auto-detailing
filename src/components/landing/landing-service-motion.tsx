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
// rises, section headings reveal word by word, photos wipe up out of black, cards and price rows ease in, and on
// desktop Lenis smooth scrolling, the hero parallax and the gold progress bar. Reduced motion gets none of it, and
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
      const hero = root.querySelector(".lsp-hero");
      if (hero) {
        const opening = gsap.timeline({ defaults: { ease: "power4.out" } });
        const photo = hero.querySelector(".lsp-hero-photo img");
        if (photo) opening.fromTo(photo, { scale: 1.07 }, { scale: 1, duration: .98 }, 0);
        opening.fromTo(hero.querySelectorAll(".lsp-line > span"), { yPercent: 104 }, { yPercent: 0, duration: .61 }, .16)
          .fromTo(hero.querySelectorAll(".lsp-crumbs, .landing-eyebrow, .lsp-lede, .lsp-facts, .lsp-actions"), { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: .5, stagger: .06, ease: "power3.out" }, .3);
        restores.push(finishOnFocus(hero, opening));
      }
      // Photos open like the landing's service panels: a wipe up out of black while the shot settles from 1.22.
      const frames = gsap.utils.toArray<HTMLElement>(root.querySelectorAll("main .landing-photo, .lsp-gallery-grid figure"));
      const shot = (frame: HTMLElement) => frame.querySelector("img");
      frames.forEach((frame) => { gsap.set(frame, { clipPath: "inset(100% 0 0 0)" }); gsap.set(shot(frame), { scale: 1.22 }); });
      const open = (batch: HTMLElement[], instant = false) => batch.forEach((frame, i) => {
        if (instant) { gsap.killTweensOf([frame, shot(frame)]); gsap.set([frame, shot(frame)], { clearProps: "clipPath,transform" }); return; }
        gsap.timeline({ delay: i * .16, onComplete: () => { gsap.set([frame, shot(frame)], { clearProps: "clipPath,transform" }); } })
          .to(frame, { clipPath: "inset(0% 0 0 0)", duration: 1.2, ease: "power4.inOut" }, 0)
          .to(shot(frame), { scale: 1, duration: 1.9, ease: "power3.out" }, 0);
      });
      const framed = ScrollTrigger.batch(frames, { start: "top 88%", once: true, onEnter: (batch) => open(batch as HTMLElement[]) });
      const focusFrame = (event: FocusEvent) => { const card = (event.target as Element).closest(".landing-service-card, .lsp-gallery-grid li"); const frame = card?.querySelector<HTMLElement>(".landing-photo, figure"); if (frame) open([frame], true); };
      root.addEventListener("focusin", focusFrame);
      restores.push(() => { root.removeEventListener("focusin", focusFrame); framed.forEach((t) => t.kill()); });
      // Cards, price rows, inclusions and chips ease in (the landing's compare sheet values).
      const items = gsap.utils.toArray<HTMLElement>(root.querySelectorAll("main .landing-service-card, .lsp-price-list li, .lsp-included, .lsp-text p, .lsp-chips li, .lsp-jump li"));
      gsap.set(items, { y: 24, opacity: .35 });
      const eased = ScrollTrigger.batch(items, { start: "top 90%", once: true, onEnter: (batch) => gsap.to(batch, { y: 0, opacity: 1, duration: .55, stagger: .06, ease: "power3.out", overwrite: true }) });
      const focusItem = (event: FocusEvent) => { const item = items.find((el) => el.contains(event.target as Node)); if (item) gsap.to(item, { y: 0, opacity: 1, duration: 0, overwrite: true }); };
      root.addEventListener("focusin", focusItem);
      restores.push(() => { root.removeEventListener("focusin", focusItem); eased.forEach((t) => t.kill()); });
      return () => restores.reverse().forEach((restore) => restore());
    });
    const headings = (desktop: boolean) => {
      const restores = [...root.querySelectorAll<HTMLElement>("main .landing-section h2")].map((heading) => revealHeading(heading, desktop));
      return () => restores.reverse().forEach((restore) => restore());
    };
    media.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      const restoreHeadings = headings(true);
      const lenis = new Lenis({ duration: .85, smoothWheel: true, syncTouch: false, autoRaf: false, prevent: (node) => !!node.closest(".landing-menu, dialog, select") });
      const tick = (seconds: number) => lenis.raf(seconds * 1000);
      lenis.on("scroll", ScrollTrigger.update); gsap.ticker.add(tick);
      const hero = root.querySelector(".lsp-hero");
      const photo = hero?.querySelector(".lsp-hero-photo");
      if (photo) gsap.to(photo, { yPercent: 7, scale: 1.07, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: .45 } });
      const progress = root.querySelector(".landing-progress");
      if (progress) gsap.fromTo(progress, { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger: { trigger: root, start: "top top", end: "bottom bottom", scrub: true } });
      // The category jump links glide like the rest of the scroll.
      const jump = (event: MouseEvent) => {
        const link = (event.target as Element).closest<HTMLAnchorElement>(".lsp-jump a");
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
