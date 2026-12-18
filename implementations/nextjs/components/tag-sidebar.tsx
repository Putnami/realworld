import Link from "next/link";
import { listTags } from "@/lib/services/tags";

export async function TagSidebar() {
  const tags = await listTags(30);
  return (
    <div className="sidebar">
      <p>Popular Tags</p>
      <div className="tag-list">
        {tags.length === 0 && <span>No tags are here... yet.</span>}
        {tags.map((tag) => (
          <Link key={tag} href={`/tag/${encodeURIComponent(tag)}`} className="tag-pill tag-default">
            {tag}
          </Link>
        ))}
      </div>
    </div>
  );
}
