import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findPart } from "@/data/parts";
import { requireUser } from "@/data/session";
import { SPECS } from "../../format";
import { PageFrame } from "../../page-frame";
import { EditForm } from "./edit-form";

// Read through the same rule as the page, so a draft's title gives a viewer nothing away.
export async function generateMetadata({ params }: PageProps<"/parts/[slug]">): Promise<Metadata> {
  const part = await findPart((await params).slug);
  if (!part) notFound();
  return { title: `${part.name}, ${part.partNo}` };
}

export default async function PartPage({ params }: PageProps<"/parts/[slug]">) {
  const user = await requireUser();
  const { slug } = await params;
  // For a viewer the database returns no row for a draft, so a draft and a typo end on the same page.
  const part = await findPart(slug);
  if (!part) notFound();

  return (
    <PageFrame user={user}>
      <Link href="/" className="link">
        Back to all parts
      </Link>
      <h1 className="mt-4 font-semibold text-3xl">{part.name}</h1>
      <p className="mt-1 text-quiet">
        <span className="font-mono">{part.partNo}</span>
        {part.status === "draft" && <span className="ml-2 font-semibold text-stop">Draft</span>}
      </p>
      <p className="mt-4 max-w-2xl">{part.summary}</p>

      <dl className="mt-6 max-w-2xl">
        {SPECS.map(({ label, value }) => (
          <div key={label} className="flex gap-4 border-line border-b py-2">
            <dt className="w-44 text-quiet">{label}</dt>
            <dd className="font-medium tabular-nums">{value(part)}</dd>
          </div>
        ))}
      </dl>

      {user.role === "editor" && (
        <EditForm
          part={{
            slug: part.slug,
            name: part.name,
            summary: part.summary,
            status: part.status,
            version: part.version,
          }}
        />
      )}
    </PageFrame>
  );
}
