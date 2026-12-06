import { spotSrc } from "@/lib/site-media";

// Pure choice of the homepage background video file. No DOM access, so it is unit-tested and safe to import anywhere.
export const HERO_VIDEO_FILES = {
  desktop: spotSrc("home.hero.video"),
  phone: spotSrc("home.hero.video-phone"),
} as const;

export const HERO_POSTER_FILES = {
  desktop: spotSrc("home.hero.poster"),
  phone: spotSrc("home.hero.poster-phone"),
} as const;

/** Widest viewport (CSS px) that gets the lighter 720p file and poster. Keep in step with the media query in the styles. */
export const HERO_PHONE_MAX_WIDTH = 800;

export type HeroVideoInput = {
  width: number;
  reducedMotion: boolean;
  saveData: boolean;
  effectiveType: string | undefined;
};

export type HeroVideoFiles = Readonly<{ desktop: string; phone: string }>;

/** Returns the file to load, or null when only the poster should show (reduced motion, data-saver, 2G). */
export function chooseHeroVideo({ width, reducedMotion, saveData, effectiveType }: HeroVideoInput, files: HeroVideoFiles = HERO_VIDEO_FILES): string | null {
  if (reducedMotion || saveData) return null;
  if (effectiveType === "slow-2g" || effectiveType === "2g") return null;
  return width <= HERO_PHONE_MAX_WIDTH ? files.phone : files.desktop;
}
