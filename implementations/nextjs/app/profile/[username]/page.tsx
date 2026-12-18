import { ProfileView } from "@/components/profile-view";
import { pageNumber } from "@/lib/format";

export default async function ProfilePage({ params, searchParams }: PageProps<"/profile/[username]">) {
  const { username } = await params;
  const q = await searchParams;
  return <ProfileView username={decodeURIComponent(username)} tab="authored" page={pageNumber(q.page)} />;
}
