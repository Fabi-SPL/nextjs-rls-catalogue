// One command for the whole example: start PostgreSQL, migrate, seed, then run Next.js on top.
//   node scripts/demo.ts          build and serve on http://127.0.0.1:3200
//   node scripts/demo.ts dev      the same with the development server
//   node scripts/demo.ts test     fresh database on its own port, started by Playwright
import { spawn, spawnSync } from "node:child_process";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import { connection, createSecrets, dataDir, LOCAL, type Mode, readSecrets } from "./local.ts";
import { seed } from "./seed.ts";

const command = process.argv[2] ?? "serve";
const mode: Mode = command === "test" ? "test" : "demo";
const { dbPort, webPort } = LOCAL[mode];

// Written once the database exists. Without it an earlier first start broke off halfway, so begin again.
const ready = `${dataDir(mode)}.ready`;
if (mode === "test" || !existsSync(ready)) rmSync(dataDir(mode), { recursive: true, force: true });
const fresh = !existsSync(dataDir(mode));
if (fresh) createSecrets(mode);

let said = ""; // PostgreSQL's last words, shown when it does not start
const postgres = new EmbeddedPostgres({
  databaseDir: dataDir(mode),
  port: dbPort,
  user: "postgres",
  password: readSecrets(mode).postgres,
  authMethod: "scram-sha-256",
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  // The last three keep PostgreSQL from starting a helper process again. On Windows it is ended by force, and a helper
  // started in that very moment would stay behind and keep the port.
  postgresFlags: [
    "listen_addresses=127.0.0.1",
    "io_method=sync",
    "restart_after_crash=off",
    "max_logical_replication_workers=0",
  ].flatMap((setting) => ["-c", setting]),
  onLog: (words) => {
    said = `${said}${words}`.slice(-2000);
  },
});
if (fresh) await postgres.initialise();
said = ""; // only what the start itself says
await postgres.start().catch(() => {
  console.error(`PostgreSQL did not start.\n${said}`);
  process.exit(1);
});
if (fresh) await postgres.createDatabase("catalogue");
writeFileSync(ready, "");

const owner = new pg.Client(connection(mode, "postgres"));
await owner.connect();
const ownerDb = drizzle(owner);
await migrate(ownerDb, { migrationsFolder: "drizzle" });
const app = connection(mode, "catalogue_app");
await owner.query(`alter role catalogue_app login password ${owner.escapeLiteral(app.password)}`);
await seed(ownerDb);
await owner.end();

const env = {
  ...process.env,
  PGHOST: app.host,
  PGPORT: String(app.port),
  PGDATABASE: app.database,
  PGUSER: app.user,
  PGPASSWORD: app.password,
  BETTER_AUTH_URL: `http://127.0.0.1:${webPort}`,
  BETTER_AUTH_SECRET: readSecrets(mode).session,
};
const next = "node_modules/next/dist/bin/next";

if (command !== "dev") {
  const build = spawnSync(process.execPath, [next, "build"], { env, stdio: "inherit" });
  if (build.status !== 0) {
    await postgres.stop();
    process.exit(build.status ?? 1);
  }
}

const serve = [next, command === "dev" ? "dev" : "start", "-H", "127.0.0.1", "-p", String(webPort)];
const web = spawn(process.execPath, serve, { env, stdio: "inherit" });
const stop = () => web.kill();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
web.on("exit", async (code) => {
  await postgres.stop();
  process.exit(code ?? 0);
});
