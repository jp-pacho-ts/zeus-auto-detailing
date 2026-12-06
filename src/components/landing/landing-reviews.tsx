import { SAMPLE_REVIEWS, type SiteReview } from "@/lib/site-reviews";
import Image from "next/image";
import { pagePhoto } from "./landing-photos";

function ReviewCards({ reviews }: { reviews: readonly SiteReview[] }) {
  return SAMPLE_REVIEWS.map(({ slot: photo, ...sample }) => {
    const saved = reviews.find((review) => review.slot === photo);
    const { service, quote } = saved ?? sample;
    const image = pagePhoto(photo);
    return (
      <figure className="landing-review-frame" key={photo}>
        <Image
          src={image.src}
          alt={image.alt}
          width={1600}
          height={1200}
          sizes="(max-width: 767px) 79vw, (max-width: 1120px) 280px, 25vw"
          style={{ objectPosition: image.position }}
        />
        <figcaption>
          {!saved && <span className="landing-review-sample">Sample review</span>}
          <div className="landing-review-copy">
            <p>&ldquo;{quote}&rdquo;</p>
            <span>{service}</span>
          </div>
        </figcaption>
      </figure>
    );
  });
}

export function LandingReviews({ reviews = [] }: { reviews?: readonly SiteReview[] }) {
  return (
    <section id="reviews" className="landing-section landing-reviews" aria-labelledby="landing-reviews-title">
      <div className="landing-wrap landing-section-heading landing-review-head">
        <div>
          <p className="landing-eyebrow">In their words</p>
          <h2 id="landing-reviews-title">Customer experiences<span className="landing-gold-dot">.</span></h2>
        </div>
        {reviews.length === 0 && <p className="landing-muted landing-care-lede">Sample reviews for this preview. Customer feedback will appear here.</p>}
      </div>
      <div className="landing-review-window" role="group" tabIndex={0} aria-label="Customer experiences. Focus or hover to pause the strip.">
        <div className="landing-review-track">
          <div className="landing-review-group"><ReviewCards reviews={reviews} /></div>
          <div className="landing-review-group" aria-hidden="true" inert><ReviewCards reviews={reviews} /></div>
        </div>
      </div>
    </section>
  );
}
