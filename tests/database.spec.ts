// The access rules, asked of PostgreSQL directly. No page and no app code is involved,
// so these tests stay true when somebody rewrites the web app.
import { expect, test } from "@playwright/test";
import pg from "pg";
import { connection } from "../scripts/local.ts";
import { DRAFTS, PUBLISHED } from "../scripts/seed.ts";

type DbRole = "catalogue_viewer" | "catalogue_editor";

let app: pg.Pool;
let owner: pg.Pool;

test.beforeAll(() => {
  // One connection each: if a role stuck to the connection, the next test would inherit it and fail.
  app = new pg.Pool({ ...connection("test", "catalogue_app"), max: 1 });
  owner = new pg.Pool({ ...connection("test", "postgres"), max: 1 });
});
test.afterAll(async () => {
  await app.end();
  await owner.end();
});

/** Runs one transaction and always rolls it back, so every test starts from the seeded data. */
async function rolledBack<T>(pool: pg.Pool, run: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    return await run(client);
  } finally {
    await client.query("rollback");
    client.release();
  }
}

const asRole = <T>(role: DbRole, userId: string, run: (client: pg.PoolClient) => Promise<T>) =>
  rolledBack(app, async (client) => {
    await client.query(`set local role ${role}`);
    await client.query("select set_config('app.user_id', $1, true)", [userId]);
    return run(client);
  });

const count = async (client: pg.PoolClient, status: string) =>
  (await client.query("select count(*)::int as n from parts where status = $1", [status])).rows[0].n;

test("a viewer reads every published part and no draft", async () => {
  await asRole("catalogue_viewer", "demo-viewer", async (client) => {
    expect(await count(client, "published")).toBe(PUBLISHED);
    expect(await count(client, "draft")).toBe(0);
  });
});

test("an editor reads drafts too", async () => {
  await asRole("catalogue_editor", "demo-editor", async (client) => {
    expect(await count(client, "published")).toBe(PUBLISHED);
    expect(await count(client, "draft")).toBe(DRAFTS);
  });
});

test("a viewer cannot change, add or delete a part", async () => {
  for (const statement of [
    "update parts set name = 'changed'",
    "insert into parts (slug) values ('new')",
    "delete from parts",
  ]) {
    await expect(asRole("catalogue_viewer", "demo-viewer", (client) => client.query(statement))).rejects.toThrow(
      "permission denied for table parts",
    );
  }
});

test("an editor changes a part under their own id, not under somebody else's", async () => {
  const update = "update parts set name = 'changed', updated_by = $1 where slug = 'ex-pd-040'";
  const own = await asRole("catalogue_editor", "demo-editor", (client) => client.query(update, ["demo-editor"]));
  expect(own.rowCount).toBe(1);
  await expect(
    asRole("catalogue_editor", "demo-editor", (client) => client.query(update, ["demo-viewer"])),
  ).rejects.toThrow("violates row-level security policy");
});

test("an editor cannot change a part number, and cannot delete", async () => {
  await expect(
    asRole("catalogue_editor", "demo-editor", (client) => client.query("update parts set part_no = 'X'")),
  ).rejects.toThrow("permission denied");
  await expect(
    asRole("catalogue_editor", "demo-editor", (client) => client.query("delete from parts")),
  ).rejects.toThrow("permission denied");
});

test("a query that forgets to pick a role gets an error, not the rows", async () => {
  await expect(rolledBack(app, (client) => client.query("select * from parts"))).rejects.toThrow(
    "permission denied for table parts",
  );
});

test("a role ends with its transaction, on the same pooled connection", async () => {
  const before = await app.query("select pg_backend_pid() as pid");
  await asRole("catalogue_editor", "demo-editor", (client) => client.query("select 1"));
  const after = await app.query(
    "select pg_backend_pid() as pid, current_user as who, current_setting('app.user_id', true) as id",
  );
  expect(after.rows[0].pid).toBe(before.rows[0].pid);
  expect(after.rows[0].who).toBe("catalogue_app");
  expect(after.rows[0].id || null).toBeNull();
});

test("the app cannot promote a person, and neither role can read accounts", async () => {
  await expect(rolledBack(app, (client) => client.query(`update "user" set role = 'editor'`))).rejects.toThrow(
    "permission denied for table user",
  );
  for (const role of ["catalogue_viewer", "catalogue_editor"] as const) {
    await expect(asRole(role, "demo-viewer", (client) => client.query("select * from account"))).rejects.toThrow(
      "permission denied for table account",
    );
  }
});

test("counter-check: with the viewer policy loosened, drafts do leak", async () => {
  // If this one ever fails, the first test above has stopped proving anything.
  await rolledBack(owner, async (client) => {
    await client.query('alter policy "viewers read published parts" on parts using (true)');
    await client.query("set local role catalogue_viewer");
    expect(await count(client, "draft")).toBe(DRAFTS);
  });
});
