import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Parts catalogue", template: "%s · Parts catalogue" },
  description: "Example: a parts catalogue whose access rules live in PostgreSQL.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col bg-white font-sans text-ink">
        <a
          href="#content"
          className="absolute -top-20 left-4 z-10 bg-white px-4 py-2 font-medium underline focus:top-4"
        >
          Skip to content
        </a>
        {children}
        <footer className="mx-auto mt-auto w-full max-w-6xl px-4 pt-12 pb-8 text-quiet text-sm sm:px-6">
          Example project. Every part, maker and value is invented.
        </footer>
      </body>
    </html>
  );
}
