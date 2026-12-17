import { ProfileView } from "@/components/ProfileView";
import { pageNumber } from "@/lib/format";

export default async function ProfilePage({ params, searchParams }: PageProps<"/profile/[username]">) {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  return <ProfileView username={decodeURIComponent(username)} tab="articles" page={pageNumber(query.page)} />;
}
