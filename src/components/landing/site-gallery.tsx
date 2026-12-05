import Image from "next/image";
import type { SiteGallery as Gallery, SiteGalleryItem } from "@/lib/site-media";

// A website CMS gallery (src/lib/site-media.ts): the admin's photos in their order, else the page's shipped photos. Nothing
// when both are empty, so a page shows no empty box. Square cells, the Partners gallery markup and CSS.
export function SiteGallery({ items, fallback }: { items?: readonly SiteGalleryItem[]; fallback: Gallery["fallback"] }) {
  const shown = items?.length ? items.map((i) => ({ key: i.id, src: i.src, alt: i.alt ?? i.caption ?? "" })) : fallback.map(([src, alt]) => ({ key: src, src, alt }));
  if (shown.length === 0) return null;
  return (
    <ul className="partners-gallery">
      {shown.map((p) => <li key={p.key}><Image src={p.src} alt={p.alt} width={1600} height={1600} sizes="(max-width: 767px) 50vw, 25vw" /></li>)}
    </ul>
  );
}
