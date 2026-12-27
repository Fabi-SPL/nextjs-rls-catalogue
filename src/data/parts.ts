import "server-only";
import { and, asc, desc, eq, gte, ilike, inArray, or, sql } from "drizzle-orm";
import { cache } from "react";
import { z } from "zod";
import { asUser } from "@/db/client";
import { CATEGORIES, type Part, parts, STATUSES } from "@/db/schema";
import { requireUser } from "./session";

export const COMPARE_MAX = 4;

/** PostgreSQL stores no zero byte in text and answers one with an error. */
const storable = (text: string) => !text.includes("\0");

/** Reads the address bar. Anything we do not understand falls back to "no filter" instead of an error page. */
export const catalogueQuery = z.object({
  q: z.string().trim().max(80).refine(storable).catch(""),
  category: z.enum(["", ...CATEGORIES]).catch(""),
  bandwidth: z.coerce.number().min(0).max(1000).catch(0),
  sort: z.enum(["name", "bandwidth", "loss"]).catch("name"),
});
export type CatalogueQuery = z.infer<typeof catalogueQuery>;

export const partInput = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Use at least 3 characters.")
    .max(80, "Use at most 80 characters.")
    .refine(storable, "Remove the invisible character."),
  summary: z
    .string()
    .trim()
    .min(10, "Use at least 10 characters.")
    .max(400, "Use at most 400 characters.")
    .refine(storable, "Remove the invisible character."),
  status: z.enum(STATUSES, "Pick draft or published."),
  version: z.coerce.number().int().positive(),
});
export type PartInput = z.infer<typeof partInput>;

export type SaveResult = { kind: "saved" } | { kind: "conflict" } | { kind: "refused" };

const ORDER = {
  name: asc(parts.name),
  bandwidth: sql`${parts.bandwidthGhz} desc nulls last`,
  loss: sql`${parts.insertionLossDb} asc nulls last`,
};

export async function findParts(query: CatalogueQuery): Promise<Part[]> {
  const user = await requireUser();
  // A typed % or _ is a character to look for, not a wildcard.
  const like = `%${query.q.replace(/[\\%_]/g, "\\$&")}%`;
  return asUser(user, (tx) =>
    tx
      .select()
      .from(parts)
      .where(
        and(
          query.q ? or(ilike(parts.name, like), ilike(parts.partNo, like), ilike(parts.maker, like)) : undefined,
          query.category ? eq(parts.category, query.category) : undefined,
          query.bandwidth > 0 ? gte(parts.bandwidthGhz, query.bandwidth) : undefined,
        ),
      )
      .orderBy(ORDER[query.sort], asc(parts.id)),
  );
}

/** Read once per request: the page and its title both ask. */
export const findPart = cache(async (slug: string): Promise<Part | undefined> => {
  const user = await requireUser();
  const rows = await asUser(user, (tx) => tx.select().from(parts).where(eq(parts.slug, slug)).limit(1));
  return rows[0];
});

export async function findPartsToCompare(asked: string[]): Promise<Part[]> {
  const user = await requireUser();
  const slugs = asked.filter(storable);
  if (slugs.length === 0) return [];
  return asUser(user, (tx) =>
    tx.select().from(parts).where(inArray(parts.slug, slugs)).orderBy(desc(parts.bandwidthGhz), asc(parts.id)),
  );
}

export async function savePart(slug: string, input: PartInput): Promise<SaveResult> {
  const user = await requireUser();
  // The database refuses a viewer as well. This line only gives a person a sentence instead of an error.
  if (user.role !== "editor") return { kind: "refused" };

  const saved = await asUser(user, (tx) =>
    tx
      .update(parts)
      .set({
        name: input.name,
        summary: input.summary,
        status: input.status,
        version: sql`${parts.version} + 1`,
        updatedBy: user.id,
        updatedAt: sql`now()`,
      })
      // No row matches when somebody else saved first.
      .where(and(eq(parts.slug, slug), eq(parts.version, input.version)))
      .returning({ id: parts.id }),
  );
  return saved.length === 1 ? { kind: "saved" } : { kind: "conflict" };
}
