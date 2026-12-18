import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { SettingsForm } from "@/components/settings-form";

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return (
    <SettingsForm
      initial={{ image: user.image ?? "", username: user.username, bio: user.bio ?? "", email: user.email }}
    />
  );
}
