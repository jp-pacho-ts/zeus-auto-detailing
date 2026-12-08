// Service photos and long descriptions (20261130000000). Plain constants, safe for client components; the database
// functions repeat each limit.
export const MAX_LONG_DESCRIPTION = 4000;
export const MAX_PHOTO_CAPTION = 120;
export const MAX_GALLERY_PHOTOS = 6;
export const MAX_DURATION_LABEL = 40; // the website time line (20261208020000)

// The one public URL of a stored service photo (src/app/api/services/photos/[photoId]). A replaced photo gets a new id,
// so a URL always shows the same image.
export const servicePhotoSrc = (photoId: string) => `/api/services/photos/${photoId}`;
