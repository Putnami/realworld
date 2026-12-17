"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, registerAction, type FormState } from "@/app/actions";
import { ErrorList } from "./ErrorList";

export function AuthForm({ mode, next }: { mode: "login" | "register"; next?: string }) {
  const register = mode === "register";
  const [state, action, pending] = useActionState<FormState, FormData>(register ? registerAction : loginAction, {
    errors: [],
  });
  return (
    <div className="auth-page">
      <div className="container page">
        <div className="row">
          <div className="col-md-6 offset-md-3 col-xs-12">
            <h1 className="text-xs-center">{register ? "Sign up" : "Sign in"}</h1>
            <p className="text-xs-center">
              {register ? <Link href="/login">Have an account?</Link> : <Link href="/register">Need an account?</Link>}
            </p>
            <ErrorList errors={state.errors} />
            <form action={action}>
              {next && <input type="hidden" name="next" value={next} />}
              {register && (
                <fieldset className="form-group">
                  <input className="form-control form-control-lg" type="text" name="username" placeholder="Username" />
                </fieldset>
              )}
              <fieldset className="form-group">
                <input className="form-control form-control-lg" type="email" name="email" placeholder="Email" />
              </fieldset>
              <fieldset className="form-group">
                <input className="form-control form-control-lg" type="password" name="password" placeholder="Password" />
              </fieldset>
              <button className="btn btn-lg btn-primary pull-xs-right" type="submit" disabled={pending}>
                {register ? "Sign up" : "Sign in"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
