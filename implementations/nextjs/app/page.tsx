import { HomeFeed } from "@/components/home-feed";
import { pageNumber } from "@/lib/format";

export default async function Home({ searchParams }: PageProps<"/">) {
  const q = await searchParams;
  const tab = q.feed === "following" ? ({ kind: "following" } as const) : ({ kind: "global" } as const);
  return <HomeFeed tab={tab} page={pageNumber(q.page)} />;
}
