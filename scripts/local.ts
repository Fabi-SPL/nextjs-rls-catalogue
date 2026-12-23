import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

// Where the local PostgreSQL lives. It listens on this machine only.
// `test` has its own port and folder, so a test run never touches the data you clicked together.
export const LOCAL = {
  demo: { dbPort: 54329, webPort: 3200 },
  test: { dbPort: 54330, webPort: 3100 },
} as const;

export type Mode = keyof typeof LOCAL;
export type Login = "postgres" | "catalogue_app";

export const dataDir = (mode: Mode) => `.pg/${mode}`;
const secretsFile = (mode: Mode) => `.pg/${mode}.json`;

/** Fresh random values for a new database, kept in the ignored .pg folder next to it. */
export function createSecrets(mode: Mode): void {
  const secret = () => randomBytes(24).toString("hex");
  mkdirSync(".pg", { recursive: true });
  writeFileSync(secretsFile(mode), JSON.stringify({ postgres: secret(), catalogue_app: secret(), session: secret() }));
}

export const readSecrets = (mode: Mode): Record<Login | "session", string> =>
  JSON.parse(readFileSync(secretsFile(mode), "utf8"));

/** `postgres` owns the tables and runs migrations and seed. The web app only ever gets `catalogue_app`. */
export const connection = (mode: Mode, login: Login) => ({
  host: "127.0.0.1",
  port: LOCAL[mode].dbPort,
  database: "catalogue",
  user: login,
  password: readSecrets(mode)[login],
});
