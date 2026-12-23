import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db/client";
import * as schema from "@/db/schema";

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true, disableSignUp: true },
  user: {
    additionalFields: {
      role: { type: [...schema.ROLES], required: true, input: false },
    },
  },
  plugins: [nextCookies()], // has to stay last
});

export type CurrentUser = { id: string; name: string; role: schema.Role };

/** Who is asking, read once per request. Anyone without a session goes to the sign-in page. */
export const requireUser = cache(async (): Promise<CurrentUser> => {
  const current = await auth.api.getSession({ headers: await headers() });
  if (!current) redirect("/sign-in");
  const { id, name, role } = current.user;
  return { id, name, role: role === "editor" ? "editor" : "viewer" };
});
