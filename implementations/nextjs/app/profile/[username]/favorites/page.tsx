import { ProfileView } from "@/components/profile-view";
import { pageNumber } from "@/lib/format";

export default async function FavoritesPage({ params, searchParams }: PageProps<"/profile/[username]/favorites">) {
  const { username } = await params;
  const q = await searchParams;
  return <ProfileView username={decodeURIComponent(username)} tab="favorited" page={pageNumber(q.page)} />;
}
