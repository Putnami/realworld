"use client";

import { useActionState } from "react";
import { updateSettingsAction, type FormState } from "@/app/actions";
import { ErrorList } from "./ErrorList";
import type { NavUser } from "./NavBar";

export function SettingsForm({ user }: { user: NavUser }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateSettingsAction, { errors: [] });
  return (
    <>
      <ErrorList errors={state.errors} />
      <form action={action}>
        <fieldset disabled={pending}>
          <fieldset className="form-group">
            <input
              className="form-control"
              type="text"
              name="image"
              placeholder="URL of profile picture"
              defaultValue={user.image ?? ""}
            />
          </fieldset>
          <fieldset className="form-group">
            <input
              className="form-control form-control-lg"
              type="text"
              name="username"
              placeholder="Your Name"
              defaultValue={user.username}
            />
          </fieldset>
          <fieldset className="form-group">
            <textarea
              className="form-control form-control-lg"
              rows={8}
              name="bio"
              placeholder="Short bio about you"
              defaultValue={user.bio ?? ""}
            ></textarea>
          </fieldset>
          <fieldset className="form-group">
            <input
              className="form-control form-control-lg"
              type="email"
              name="email"
              placeholder="Email"
              defaultValue={user.email}
            />
          </fieldset>
          <fieldset className="form-group">
            <input
              className="form-control form-control-lg"
              type="password"
              name="password"
              placeholder="New Password"
              autoComplete="new-password"
            />
          </fieldset>
          <button className="btn btn-lg btn-primary pull-xs-right" type="submit">
            Update Settings
          </button>
        </fieldset>
      </form>
    </>
  );
}
