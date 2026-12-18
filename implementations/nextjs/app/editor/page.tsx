import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { EditorForm } from "@/components/editor-form";

export default async function NewArticlePage() {
  if (!(await getSessionUser())) redirect("/login");
  return <EditorForm initial={{ title: "", description: "", body: "", tagList: [] }} />;
}
