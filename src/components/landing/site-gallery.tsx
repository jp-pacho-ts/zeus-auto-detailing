import Image from "next/image";
import { siteSpot, spotSrc, type SiteGallery as Gallery, type SiteGalleryItem } from "@/lib/site-media";

// A website CMS gallery (src/lib/site-media.ts): its fixed spots (shipped photos, each replaceable), then the admin's added photos
// in their order. Nothing when both are empty, so a page shows no empty box. Square cells, the Partners gallery markup and CSS.
export function SiteGallery({ items, fixed }: { items?: readonly SiteGalleryItem[]; fixed: Gallery["fixed"] }) {
  const shown = [
    ...fixed.map((key) => ({ key, src: spotSrc(key), alt: siteSpot(key)?.alt ?? "" })),
    ...(items ?? []).map((i) => ({ key: i.id, src: i.src, alt: i.alt ?? i.caption ?? "" })),
  ];
  if (shown.length === 0) return null;
  return (
    <ul className="partners-gallery">
      {shown.map((p) => <li key={p.key}><Image src={p.src} alt={p.alt} width={1600} height={1600} sizes="(max-width: 767px) 50vw, 25vw" /></li>)}
    </ul>
  );
}
