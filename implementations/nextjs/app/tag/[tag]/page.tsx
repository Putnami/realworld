import { HomeFeed } from "@/components/home-feed";
import { pageNumber } from "@/lib/format";

export default async function TagPage({ params, searchParams }: PageProps<"/tag/[tag]">) {
  const { tag } = await params;
  const q = await searchParams;
  return <HomeFeed tab={{ kind: "tag", tag: decodeURIComponent(tag) }} page={pageNumber(q.page)} />;
}
