import { gsap } from "gsap";

// Partners-only motion, mounted by LandingLifecycle inside gsap.matchMedia: the context reverts every tween when the
// query stops matching, so each cleanup only undoes what GSAP does not own (classes, counter text).

// Owner 2026-12-06: the same window darkens through the six Nexus shades as the section scrolls past.
// Shot k+1 fades in over shot k during timeline time k+.2..k+.8, so the shot on screen is floor(time + .5).
export function mountTintScene(section: HTMLElement) {
  const shots = [...section.querySelectorAll<HTMLElement>(".partners-tint-shot")];
  const counter = section.querySelector("[data-tint-shot]");
  const names = [...section.querySelectorAll(".partners-tint-names li")];
  if (shots.length < 2 || !counter) return;

  section.classList.add("is-motion-scene");
  let current = -1;
  const mark = (index: number) => {
    if (index === current) return;
    current = index;
    counter.textContent = String(index + 1).padStart(2, "0");
    names.forEach((name, i) => name.toggleAttribute("data-active", i === index));
  };
  mark(0);

  const scene = gsap.timeline({ scrollTrigger: { trigger: section, start: "top top", end: "bottom bottom", scrub: .4, invalidateOnRefresh: true } });
  shots.slice(1).forEach((shot, k) => {
    const previous = shots[k].querySelector("figcaption");
    if (previous) scene.to(previous, { autoAlpha: 0, duration: .2, ease: "none" }, k + .2);
    scene.fromTo(shot, { autoAlpha: 0 }, { autoAlpha: 1, duration: .6, ease: "none" }, k + .2);
    const photo = shot.querySelector("img");
    if (photo) scene.fromTo(photo, { scale: 1.08 }, { scale: 1, duration: .8, ease: "power2.out" }, k + .2);
    const name = shot.querySelector(".partners-tint-name");
    if (name) scene.fromTo(name, { yPercent: 100, clipPath: "inset(0% 0% 100% 0%)" }, { yPercent: 0, clipPath: "inset(0% 0% 0% 0%)", duration: .4, ease: "power3.out" }, k + .5);
  });
  scene.to({}, { duration: .4 }, shots.length - 1); // the last shade rests before the section scrolls away
  scene.eventCallback("onUpdate", () => mark(Math.min(shots.length - 1, Math.floor(scene.time() + .5))));

  return () => {
    section.classList.remove("is-motion-scene");
    counter.textContent = "01";
    names.forEach((name) => name.removeAttribute("data-active"));
  };
}
