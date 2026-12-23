"use client";

import { useActionState } from "react";
import type { Part } from "@/db/schema";
import { type EditState, editPart } from "./actions";

const MESSAGE: Record<Exclude<EditState["result"], "untouched">, string> = {
  saved: "Saved.",
  invalid: "Not saved. Please check the marked fields.",
  conflict:
    "Not saved. Somebody else changed this part in the meantime. Your text is still here: copy it, then reload the page.",
  refused: "Not saved. Your account can read parts but not change them.",
};

export function EditForm({ part }: { part: Pick<Part, "slug" | "name" | "summary" | "status" | "version"> }) {
  const untouched: EditState = { result: "untouched" };
  const [state, action, pending] = useActionState(editPart.bind(null, part.slug), untouched);
  // React clears a form after its action ran, so what was typed comes back from the server.
  const shown = state.typed ?? part;

  return (
    <section aria-labelledby="edit" className="mt-10 max-w-2xl rounded bg-wash p-4 sm:p-6">
      <h2 id="edit" className="font-semibold text-xl">
        Edit
      </h2>
      <p role="status" className={`mt-2 min-h-6 font-medium ${state.result === "saved" ? "text-accent" : "text-stop"}`}>
        {state.result !== "untouched" && !pending && MESSAGE[state.result]}
      </p>
      <form action={action} className="mt-2 grid gap-5" noValidate>
        <input type="hidden" name="version" value={part.version} />
        <div>
          <label htmlFor="name" className="mb-1 block font-medium">
            Name
          </label>
          <input
            id="name"
            name="name"
            defaultValue={shown.name}
            aria-invalid={Boolean(state.errors?.name)}
            aria-describedby="name-error"
            className="field"
          />
          <FieldError id="name-error" messages={state.errors?.name} />
        </div>
        <div>
          <label htmlFor="summary" className="mb-1 block font-medium">
            Summary
          </label>
          <textarea
            id="summary"
            name="summary"
            rows={4}
            defaultValue={shown.summary}
            aria-invalid={Boolean(state.errors?.summary)}
            aria-describedby="summary-error"
            className="field"
          />
          <FieldError id="summary-error" messages={state.errors?.summary} />
        </div>
        <fieldset>
          <legend className="mb-1 font-medium">Who can see it</legend>
          <label className="flex min-h-8 items-center gap-2">
            <input
              type="radio"
              name="status"
              value="draft"
              defaultChecked={shown.status === "draft"}
              className="size-5 accent-accent"
            />
            Draft, editors only
          </label>
          <label className="flex min-h-8 items-center gap-2">
            <input
              type="radio"
              name="status"
              value="published"
              defaultChecked={shown.status === "published"}
              className="size-5 accent-accent"
            />
            Published, everyone signed in
          </label>
        </fieldset>
        {/* aria-disabled, not disabled: a disabled button loses the focus, and a keyboard user their place. */}
        <button
          type="submit"
          aria-disabled={pending}
          onClick={(event) => pending && event.preventDefault()}
          className="button justify-self-start"
        >
          {pending ? "Saving" : "Save"}
        </button>
      </form>
    </section>
  );
}

function FieldError({ id, messages }: { id: string; messages?: string[] }) {
  return (
    <p id={id} className="text-stop">
      {messages?.[0]}
    </p>
  );
}
