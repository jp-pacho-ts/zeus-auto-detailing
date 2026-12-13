import { websiteText, type WebsiteCopy } from "@/lib/website-copy";
import { SAMPLE_REVIEWS, type SiteReview } from "@/lib/site-reviews";
import type { SiteSpotVersions } from "@/lib/site-media";
import Image from "next/image";
import { pagePhoto } from "./landing-photos";

function ReviewCards({ reviews, versions }: { reviews?: readonly SiteReview[]; versions?: SiteSpotVersions }) {
  const cards = reviews ?? SAMPLE_REVIEWS.map((sample) => ({ ...sample, id: sample.slot, reviewer: null }));
  return cards.map(({ id, slot, reviewer, service, quote }) => {
    const image = slot ? pagePhoto(slot, versions) : null;
    return (
      <figure className="landing-review-frame" key={id}>
        {image && <Image
          src={image.src}
          alt={image.alt}
          width={1600}
          height={1200}
          sizes="(max-width: 767px) 79vw, (max-width: 1120px) 280px, 25vw"
          style={{ objectPosition: image.position }}
        />}
        <figcaption>
          {!reviews && <span className="landing-review-sample">Sample review</span>}
          <div className="landing-review-copy">
            <p>&ldquo;{quote}&rdquo;</p>
            {service && <span>{service}</span>}
            {reviewer && <footer className="mt-3 text-sm font-semibold">{reviewer}</footer>}
          </div>
        </figcaption>
      </figure>
    );
  });
}

export function LandingReviews({ copy, reviews, versions }: { copy?: WebsiteCopy; reviews?: readonly SiteReview[]; versions?: SiteSpotVersions }) {
  if (reviews?.length === 0) return null;
  const stationary = reviews !== undefined && reviews.length < 5;
  return (
    <section id="reviews" className="landing-section landing-reviews" aria-labelledby="landing-reviews-title">
      <div className="landing-wrap landing-section-heading landing-review-head">
        <div>
          <p className="landing-eyebrow">{websiteText(copy, "reviews.heading.in-their-words")}</p>
          <h2 id="landing-reviews-title">{websiteText(copy, "reviews.heading.customer-experiences")}<span className="landing-gold-dot">.</span></h2>
        </div>
        {!reviews && <p className="landing-muted landing-care-lede">{websiteText(copy, "reviews.heading.sample-reviews-for-this-preview-customer")}</p>}
      </div>
      <div className="landing-review-window" data-stationary={stationary || undefined} role="group" tabIndex={stationary ? undefined : 0} aria-label={stationary ? "Customer experiences" : "Customer experiences. Focus or hover to pause the strip."}>
        <div className="landing-review-track">
          <div className="landing-review-group"><ReviewCards reviews={reviews} versions={versions} /></div>
          {!stationary && <div className="landing-review-group" aria-hidden="true" inert><ReviewCards reviews={reviews} versions={versions} /></div>}
        </div>
      </div>
    </section>
  );
}
