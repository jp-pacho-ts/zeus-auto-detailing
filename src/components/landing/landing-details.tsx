import { useRef } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import type { ServicePackage } from "@/types/catalog-contracts";

// A service's admin-uploaded gallery, long description (20261130000000) and time line (20261208020000), in a native modal
// dialog: Escape closes it, focus stays inside and returns to the button. Nothing renders when the service has none of them.
export function LandingDetails({ service }: { service: Pick<ServicePackage, "id" | "name" | "longDescription" | "durationLabel" | "gallery"> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const gallery = service.gallery ?? [], text = service.longDescription ?? null, time = service.durationLabel ?? null;
  if (!text && !time && gallery.length === 0) return null;
  const titleId = `landing-details-${service.id}`;
  const close = () => dialog.current?.close();
  return <>
    <button type="button" className="landing-details-open" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      View details{gallery.length > 0 ? ` · ${gallery.length} photo${gallery.length === 1 ? "" : "s"}` : ""}
    </button>
    {/* A click on the backdrop (the dialog element itself, outside the body) closes it. */}
    <dialog ref={dialog} className="landing-details" aria-labelledby={titleId} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="landing-details-body">
        <div className="landing-details-head">
          <h3 id={titleId}>{service.name}</h3>
          <button type="button" className="landing-arrow" aria-label="Close details" onClick={close}><X aria-hidden="true" /></button>
        </div>
        {gallery.length > 0 && <ul className="landing-details-gallery" aria-label={`${service.name} photos`} tabIndex={0}>
          {gallery.map((p, i) => <li key={p.src}><figure>
            <Image src={p.src} alt={p.caption ?? `${service.name}, photo ${i + 1}`} width={p.width} height={p.height} sizes="(max-width: 767px) 85vw, 560px" />
            {p.caption && <figcaption>{p.caption}</figcaption>}
          </figure></li>)}
        </ul>}
        {time && <p className="landing-details-time"><span>Time</span> {time}</p>}
        {text && <div className="landing-details-text">{text.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}</div>}
      </div>
    </dialog>
  </>;
}
