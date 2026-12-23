"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/data/session";

const credentials = z.object({ email: z.email(), password: z.string().min(1).max(128) });

export type SignInState = { failed: boolean; email: string };

export async function signIn(_before: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "");
  const input = credentials.safeParse({ email, password: form.get("password") });
  if (!input.success) return { failed: true, email };
  try {
    await auth.api.signInEmail({ body: input.data, headers: await headers() });
  } catch (error) {
    if (error instanceof APIError) return { failed: true, email };
    throw error;
  }
  redirect("/");
}

export async function signOut(): Promise<void> {
  await auth.api.signOut({ headers: await headers() });
  redirect("/sign-in");
}
