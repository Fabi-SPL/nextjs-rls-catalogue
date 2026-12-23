import Form from "next/form";
import Link from "next/link";
import { COMPARE_MAX, catalogueQuery, findParts } from "@/data/parts";
import { requireUser } from "@/data/session";
import { CATEGORIES } from "@/db/schema";
import { withUnit } from "./format";
import { PageFrame } from "./page-frame";

export default async function CataloguePage({ searchParams }: PageProps<"/">) {
  const user = await requireUser();
  const query = catalogueQuery.parse(await searchParams);
  const found = await findParts(query);

  return (
    <PageFrame user={user}>
      <h1 className="font-semibold text-3xl">Parts</h1>

      <Form action="/" className="mt-6 grid items-end gap-4 rounded bg-wash p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="lg:col-span-2">
          <span className="mb-1 block font-medium">Name, part number or maker</span>
          <input type="search" name="q" defaultValue={query.q} maxLength={80} className="field" />
        </label>
        <label>
          <span className="mb-1 block font-medium">Category</span>
          <select name="category" defaultValue={query.category} className="field">
            <option value="">All</option>
            {CATEGORIES.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="mb-1 block font-medium">Bandwidth from, GHz</span>
          <input
            type="number"
            name="bandwidth"
            min={0}
            max={1000}
            step="any"
            defaultValue={query.bandwidth || ""}
            className="field"
          />
        </label>
        <label>
          <span className="mb-1 block font-medium">Sort by</span>
          <select name="sort" defaultValue={query.sort} className="field">
            <option value="name">Name</option>
            <option value="bandwidth">Highest bandwidth</option>
            <option value="loss">Lowest insertion loss</option>
          </select>
        </label>
        <div className="flex gap-3 sm:col-span-2 lg:col-span-5">
          <button type="submit" className="button">
            Show parts
          </button>
          <Link href="/" className="button-plain bg-white">
            Clear
          </Link>
        </div>
      </Form>

      <p role="status" className="mt-6 font-medium">
        {found.length === 1 ? "1 part" : `${found.length} parts`}
      </p>

      {found.length === 0 ? (
        <p className="mt-2 text-quiet">Nothing matches. Try a shorter word or a lower bandwidth.</p>
      ) : (
        <Form action="/compare" className="mt-2">
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a table that scrolls sideways has to be reachable by keyboard */}
          <section className="overflow-x-auto" aria-label="Parts found" tabIndex={0}>
            <table className="w-full min-w-3xl border-collapse text-left">
              <thead>
                <tr className="border-ink border-b-2 align-bottom">
                  <th scope="col" className="w-24 py-2 pr-3 font-medium">
                    Compare
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Part
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Maker
                  </th>
                  <th scope="col" className="py-2 pr-4 text-right font-medium">
                    Wavelength
                  </th>
                  <th scope="col" className="py-2 pr-4 text-right font-medium">
                    Bandwidth
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    Insertion loss
                  </th>
                </tr>
              </thead>
              <tbody>
                {found.map((part) => (
                  <tr key={part.id} className="border-line border-b hover:bg-wash">
                    <td className="py-3 pr-3">
                      <input
                        type="checkbox"
                        name="part"
                        value={part.slug}
                        aria-label={`Compare ${part.partNo}`}
                        className="size-6 accent-accent"
                      />
                    </td>
                    <th scope="row" className="py-3 pr-4 font-normal">
                      <Link href={`/parts/${part.slug}`} className="link">
                        {part.name}
                      </Link>
                      <span className="block text-quiet text-sm">
                        <span className="font-mono">{part.partNo}</span>
                        {part.status === "draft" && <span className="ml-2 font-semibold text-stop">Draft</span>}
                      </span>
                    </th>
                    <td className="py-3 pr-4">{part.maker}</td>
                    <td className="py-3 pr-4 text-right tabular-nums">{withUnit(part.wavelengthNm, "nm")}</td>
                    <td className="py-3 pr-4 text-right tabular-nums">{withUnit(part.bandwidthGhz, "GHz")}</td>
                    <td className="py-3 text-right tabular-nums">{withUnit(part.insertionLossDb, "dB")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <button type="submit" className="button">
              Compare ticked parts
            </button>
            <p className="text-quiet">Tick two to {COMPARE_MAX} parts.</p>
          </div>
        </Form>
      )}
    </PageFrame>
  );
}
