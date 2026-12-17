import { HomeFeed } from "@/components/HomeFeed";
import { pageNumber } from "@/lib/format";

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const query = await searchParams;
  const tab = query.feed === "following" ? ({ kind: "following" } as const) : ({ kind: "global" } as const);
  return <HomeFeed tab={tab} page={pageNumber(query.page)} />;
}
