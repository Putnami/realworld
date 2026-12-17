import { AuthForm } from "@/components/AuthForm";

export const metadata = { title: "Sign up — Conduit" };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const { next } = await searchParams;
  return <AuthForm mode="register" next={typeof next === "string" ? next : undefined} />;
}
