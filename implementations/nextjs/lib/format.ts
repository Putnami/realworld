export const DEFAULT_AVATAR = "/default-avatar.svg";

/** The avatar to show for a user image: the default avatar when the image is null or blank. */
export function avatar(image: string | null | undefined): string {
  return image && image.trim() !== "" ? image : DEFAULT_AVATAR;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export const PAGE_SIZE = 10;

export function pageNumber(value: string | string[] | undefined): number {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(n) && n > 0 ? n : 1;
}
