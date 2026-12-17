import { redirect } from "next/navigation";
import { logoutAction } from "@/app/actions";
import { SettingsForm } from "@/components/SettingsForm";
import { getViewer } from "@/lib/session";

export const metadata = { title: "Settings — Conduit" };

export default async function SettingsPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  return (
    <div className="settings-page">
      <div className="container page">
        <div className="row">
          <div className="col-md-6 offset-md-3 col-xs-12">
            <h1 className="text-xs-center">Your Settings</h1>
            <SettingsForm
              user={{ username: viewer.username, email: viewer.email, bio: viewer.bio, image: viewer.image }}
            />
            <hr />
            <form action={logoutAction}>
              <button className="btn btn-outline-danger" type="submit">
                Or click here to logout.
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
