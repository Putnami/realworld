import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { AuthForm } from "@/components/auth-form";

export default async function Page() {
  if (await getSessionUser()) redirect("/");
  return <AuthForm mode="register" />;
}
