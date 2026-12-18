export const DEFAULT_AVATAR = "/default-avatar.svg";

/** Only http(s) and same-origin image URLs are rendered; anything else falls back to the default avatar. */
export function avatar(image: string | null | undefined): string {
  if (!image) return DEFAULT_AVATAR;
  if (image.startsWith("/") && !image.startsWith("//")) return image;
  try {
    const url = new URL(image);
    return url.protocol === "http:" || url.protocol === "https:" ? image : DEFAULT_AVATAR;
  } catch {
    return DEFAULT_AVATAR;
  }
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export const PAGE_SIZE = 10;

export function pageNumber(raw: string | string[] | undefined): number {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && n > 0 ? n : 1;
}
