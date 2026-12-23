import Link from "next/link";
import type { ReactNode } from "react";
import type { CurrentUser } from "@/data/session";
import { signOut } from "./sign-in/actions";

export function PageFrame({ user, children }: { user: CurrentUser; children: ReactNode }) {
  return (
    <>
      <header className="border-line border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <Link href="/" className="mr-auto font-semibold text-lg">
            Parts catalogue
          </Link>
          <p className="text-quiet">
            {user.name}, {user.role}
          </p>
          <form action={signOut}>
            <button type="submit" className="button-plain">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main id="content" className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6">
        {children}
      </main>
    </>
  );
}
