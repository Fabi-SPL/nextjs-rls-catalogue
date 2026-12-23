import type { Metadata } from "next";
import Link from "next/link";
import { COMPARE_MAX, findPartsToCompare } from "@/data/parts";
import { requireUser } from "@/data/session";
import { SPECS } from "../format";
import { PageFrame } from "../page-frame";

export const metadata: Metadata = { title: "Compare" };

export default async function ComparePage({ searchParams }: PageProps<"/compare">) {
  const user = await requireUser();
  const { part = [] } = await searchParams;
  const asked = [...new Set([part].flat())];
  const found = await findPartsToCompare(asked.slice(0, COMPARE_MAX));
  const missing = Math.min(asked.length, COMPARE_MAX) - found.length;

  return (
    <PageFrame user={user}>
      <Link href="/" className="link">
        Back to all parts
      </Link>
      <h1 className="mt-4 font-semibold text-3xl">Compare</h1>

      {asked.length > COMPARE_MAX && (
        <p className="mt-4">
          You ticked {asked.length} parts. These are the first {COMPARE_MAX}.
        </p>
      )}
      {/* The same sentence for a draft and for a part that never existed, so it gives nothing away. */}
      {missing > 0 && <p className="mt-4">{missing === 1 ? "1 part was" : `${missing} parts were`} not found.</p>}

      {/* On a phone the table is wider than the screen, so the number of parts stands in words. */}
      {found.length > 1 && <p className="mt-4 text-quiet">{found.length} parts side by side</p>}

      {found.length < 2 ? (
        <p className="mt-4 text-quiet">Tick at least two parts in the list to see them side by side.</p>
      ) : (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a table that scrolls sideways has to be reachable by keyboard
        <section className="mt-6 scroll-px-32 overflow-x-auto" aria-label="Parts side by side" tabIndex={0}>
          <table className="w-full border-collapse text-left sm:min-w-2xl">
            <thead>
              <tr className="border-ink border-b-2 align-bottom">
                <th scope="col" className="w-28 py-2 pr-4 font-medium sm:w-44">
                  Value
                </th>
                {found.map((p) => (
                  <th key={p.id} scope="col" className="min-w-40 py-2 pr-4 font-normal">
                    <Link href={`/parts/${p.slug}`} className="link">
                      {p.name}
                    </Link>
                    <span className="block font-mono text-quiet text-sm">{p.partNo}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SPECS.map(({ label, value }) => {
                const same = new Set(found.map(value)).size === 1;
                return (
                  <tr key={label} className={`border-line border-b ${same ? "text-quiet" : ""}`}>
                    <th scope="row" className="py-3 pr-4 font-medium">
                      {label}
                      <span className="block font-normal text-sm">{same ? "same" : "differs"}</span>
                    </th>
                    {found.map((p) => (
                      <td key={p.id} className={`py-3 pr-4 tabular-nums ${same ? "" : "font-semibold"}`}>
                        {value(p)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </PageFrame>
  );
}
