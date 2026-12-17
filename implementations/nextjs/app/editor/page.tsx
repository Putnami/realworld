import { redirect } from "next/navigation";
import { EditorPage } from "@/components/EditorPage";
import { getViewer } from "@/lib/session";

export const metadata = { title: "New article — Conduit" };

export default async function NewArticlePage() {
  if (!(await getViewer())) redirect("/login");
  return <EditorPage article={{ title: "", description: "", body: "", tagList: [] }} />;
}
