import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <main id="content" className="mx-auto w-full max-w-6xl px-4 pt-16 sm:px-6">
      <h1 className="font-semibold text-3xl">Not found</h1>
      <p className="mt-4">There is nothing here that your account can open.</p>
      <Link href="/" className="link mt-4 inline-block">
        Back to all parts
      </Link>
    </main>
  );
}
