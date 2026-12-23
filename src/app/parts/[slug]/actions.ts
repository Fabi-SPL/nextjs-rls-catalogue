"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type PartInput, partInput, type SaveResult, savePart } from "@/data/parts";

export type EditState = {
  result: "untouched" | "invalid" | SaveResult["kind"];
  errors?: { [K in keyof PartInput]?: string[] };
  typed?: { name: string; summary: string; status: string };
};

/** A Server Action is a public address: whoever holds its id can post to it. The checks sit in savePart. */
export async function editPart(slug: string, _before: EditState, form: FormData): Promise<EditState> {
  const read = (name: string) => String(form.get(name) ?? "");
  const typed = { name: read("name"), summary: read("summary"), status: read("status") };

  const input = partInput.safeParse({ ...typed, version: read("version") });
  if (!input.success) return { result: "invalid", errors: z.flattenError(input.error).fieldErrors, typed };

  const { kind } = await savePart(slug, input.data);
  if (kind !== "saved") return { result: kind, typed };

  revalidatePath("/", "layout");
  return { result: "saved" };
}
