"use client";

import { useActionState } from "react";
import { signIn } from "./actions";

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, { failed: false, email: "" });
  return (
    <form action={action} className="mt-6 grid gap-5">
      <p role="alert" className="min-h-6 font-medium text-stop">
        {state.failed && !pending && "Email or password is not right."}
      </p>
      <label>
        <span className="mb-1 block font-medium">Email</span>
        <input
          type="email"
          name="email"
          autoComplete="username"
          required
          defaultValue={state.email}
          className="field"
        />
      </label>
      <label>
        <span className="mb-1 block font-medium">Password</span>
        <input type="password" name="password" autoComplete="current-password" required className="field" />
      </label>
      <button
        type="submit"
        aria-disabled={pending}
        onClick={(event) => pending && event.preventDefault()}
        className="button justify-self-start"
      >
        Sign in
      </button>
    </form>
  );
}
