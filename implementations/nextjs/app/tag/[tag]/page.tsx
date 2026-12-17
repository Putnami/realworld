import { HomeFeed } from "@/components/HomeFeed";
import { pageNumber } from "@/lib/format";

export default async function TagPage({ params, searchParams }: PageProps<"/tag/[tag]">) {
  const [{ tag }, query] = await Promise.all([params, searchParams]);
  return <HomeFeed tab={{ kind: "tag", tag: decodeURIComponent(tag) }} page={pageNumber(query.page)} />;
}
