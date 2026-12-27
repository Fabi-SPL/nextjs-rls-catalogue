# A parts catalogue whose access rules live in PostgreSQL

A small, complete example: search, filter and compare technical parts, with two roles. Viewers see published parts. Editors also see drafts and can change them. The rule sits in the database as Row Level Security, so a page that forgets to ask still cannot show a draft.

Next.js 16 (App Router, Server Components, Server Actions), React 19, TypeScript, Drizzle ORM, PostgreSQL 18, Better Auth, Zod, Tailwind CSS 4, Playwright, Bun.

Every part, maker and value in it is invented.

![The parts list as an editor sees it](docs/list.png)

## Run it

You need [Bun](https://bun.sh) and Node.js 24. PostgreSQL comes along as a package and listens on your machine only, so the demo needs nothing else. The browser tests need one more step on Linux, see below.

```sh
bun install
bun run demo
```

Then open http://127.0.0.1:3200 and sign in.

| Role   | Email              | Password         |
| ------ | ------------------ | ---------------- |
| Viewer | viewer@example.org | viewer-demo-only |
| Editor | editor@example.org | editor-demo-only |

The tests start their own database on another port:

```sh
bunx playwright install chromium
bunx playwright install-deps chromium  # Debian and Ubuntu: the browser's system libraries, uses sudo
bun run test
```

## Where to look first

| File                              | What it shows                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------ |
| `src/db/schema.ts`                | The tables and the three policies, written in Drizzle                                |
| `drizzle/0002_grants.sql`         | Which role may use which verb on which column                                        |
| `src/db/client.ts`                | `asUser`, the only way to reach the parts: role and user id last for one transaction |
| `src/data/parts.ts`               | Every read and write, with the sign-in check beside it                               |
| `src/app/parts/[slug]/actions.ts` | The Server Action behind the edit form                                               |
| `tests/database.spec.ts`          | The rules, asked of PostgreSQL without the app                                       |

## Decisions, and why

**The app's own login has no right to read parts.** It has to switch to `catalogue_viewer` or `catalogue_editor` inside a transaction first. A query that skips this step ends in "permission denied" instead of returning every row. That is the mistake this setup is built for: somebody adds a page in a year and forgets the filter.

**`set local`, never `set`.** Connections are shared. A role that outlived its transaction would hand the next visitor somebody else's rights. One test checks this on the same connection.

**An editor signs with their own id.** The update policy compares `updated_by` with the id of the signed-in person, so a change cannot be put under another name.

**A draft and a typo give the same 404.** A different answer would tell a viewer that the draft exists.

**Saving checks the version.** If two editors have the same part open, the second one is told and keeps their text.

**Search and compare are plain forms.** The state is in the address, so a result can be shared as a link, and both work without JavaScript.

## What the tests prove

`tests/database.spec.ts` talks to PostgreSQL directly as each role. Its last test loosens the viewer policy on purpose and expects drafts to leak. If it ever fails, the others have stopped proving anything.

`tests/catalogue.spec.ts` uses the app in a browser. One test records an editor's Server Action and sends it again with a viewer's session: it is refused. The same request from an editor goes through, so it was the session that stopped it. Another runs the axe rules for WCAG 2.2 A and AA on six pages. That finds missing labels and weak contrast; it does not replace a person with a screen reader.

## What is not in it

- No limit on sign-in attempts. Better Auth has one for its own routes, and this app signs in through a Server Action, so production needs one in front.
- The app's login may switch to either role. Row Level Security catches a forgotten filter here. It does not contain somebody who can already run their own SQL as the app.
- No waiting sign while a page loads on a slow line. A summary typed there before the scripts have arrived is lost.
- No single sign-on, no paging, no way to add or delete a part, no log of past versions, no container or Kubernetes files.

## Licence

MIT
