import { ProfileView } from "@/components/ProfileView";
import { pageNumber } from "@/lib/format";

export default async function FavoritesPage({ params, searchParams }: PageProps<"/profile/[username]/favorites">) {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  return <ProfileView username={decodeURIComponent(username)} tab="favorites" page={pageNumber(query.page)} />;
}
