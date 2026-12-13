// Example copy for design review. Replace only with customer feedback approved for publication.
export const SAMPLE_REVIEWS = [
  { slot: "landing.review-1", service: "Wash", quote: "Easy to book, and the car looked spotless when I picked it up." },
  { slot: "landing.review-2", service: "Detailing", quote: "The cabin felt fresh again, especially the seats and carpets." },
  { slot: "landing.review-3", service: "Graphene coating", quote: "They explained the coating options and how to care for the finish." },
  { slot: "landing.review-4", service: "Signature wash", quote: "I appreciated the care around the wheels and door edges." },
] as const;

export const MAX_REVIEW_SERVICE = 48;
export const MAX_REVIEW_QUOTE = 220;
export const MAX_REVIEWER_NAME = 80;
export type SiteReview = {
  id: string;
  slot: (typeof SAMPLE_REVIEWS)[number]["slot"] | null;
  reviewer: string | null;
  service: string | null;
  quote: string;
};

export type SiteReviewChange =
  | { action: "add"; reviewer: string; service: string | null; quote: string }
  | { action: "edit"; id: string; reviewer: string; service: string | null; quote: string }
  | { action: "delete"; id: string };
