import "server-only";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// Address and login come from PostgreSQL's own variables: PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD.
const pool = new Pool({ max: 10 });

/**
 * The app's own login. It can read what sign-in needs and nothing in `parts`:
 * a query on `parts` through this handle ends in "permission denied".
 */
export const db = drizzle(pool, { schema });

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const DB_ROLE = {
  viewer: sql.identifier("catalogue_viewer"),
  editor: sql.identifier("catalogue_editor"),
} as const;

/**
 * The only way to reach `parts`. Both settings are local to the transaction,
 * so a pooled connection goes back with no role and no user id on it.
 */
export function asUser<T>(user: { id: string; role: schema.Role }, run: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`set local role ${DB_ROLE[user.role]}`);
    await tx.execute(sql`select set_config('app.user_id', ${user.id}, true)`);
    return run(tx);
  });
}
