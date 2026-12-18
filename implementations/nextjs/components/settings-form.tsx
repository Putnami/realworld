"use client";

import { useActionState } from "react";
import { logoutAction, updateSettingsAction, type FormState } from "@/app/actions";
import { ErrorList } from "./error-list";

type Initial = { image: string; username: string; bio: string; email: string };

export function SettingsForm({ initial }: { initial: Initial }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateSettingsAction, {});
  const v = { ...initial, ...state.values };
  return (
    <div className="settings-page">
      <div className="container page">
        <div className="row">
          <div className="col-md-6 offset-md-3 col-xs-12">
            <h1 className="text-xs-center">Your Settings</h1>
            <ErrorList errors={state.errors} />
            <form action={action} key={state.nonce}>
              <fieldset>
                <fieldset className="form-group">
                  <input
                    className="form-control"
                    type="text"
                    name="image"
                    placeholder="URL of profile picture"
                    defaultValue={v.image}
                  />
                </fieldset>
                <fieldset className="form-group">
                  <input
                    className="form-control form-control-lg"
                    type="text"
                    name="username"
                    placeholder="Your Name"
                    defaultValue={v.username}
                  />
                </fieldset>
                <fieldset className="form-group">
                  <textarea
                    className="form-control form-control-lg"
                    rows={8}
                    name="bio"
                    placeholder="Short bio about you"
                    defaultValue={v.bio}
                  ></textarea>
                </fieldset>
                <fieldset className="form-group">
                  <input
                    className="form-control form-control-lg"
                    type="text"
                    name="email"
                    placeholder="Email"
                    defaultValue={v.email}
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
                <button className="btn btn-lg btn-primary pull-xs-right" type="submit" disabled={pending}>
                  Update Settings
                </button>
              </fieldset>
            </form>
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
