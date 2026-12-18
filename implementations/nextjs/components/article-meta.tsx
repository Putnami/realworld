import Link from "next/link";
import type { ProfileDto } from "@/lib/services/profiles";
import { avatar, formatDate } from "@/lib/format";

export function AuthorInfo({ author, createdAt }: { author: ProfileDto; createdAt: string }) {
  const href = `/profile/${encodeURIComponent(author.username)}`;
  return (
    <>
      <Link href={href}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={avatar(author.image)} alt="" />
      </Link>
      <div className="info">
        <Link href={href} className="author">
          {author.username}
        </Link>
        <span className="date">{formatDate(createdAt)}</span>
      </div>
    </>
  );
}
