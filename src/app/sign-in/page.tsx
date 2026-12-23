import type { Metadata } from "next";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <main id="content" className="mx-auto w-full max-w-sm px-4 pt-16">
      <h1 className="font-semibold text-3xl">Parts catalogue</h1>
      <SignInForm />
    </main>
  );
}
