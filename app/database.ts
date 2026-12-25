import { createClient, type Client, type InValue } from "@libsql/client";

let client: Client;
function connect() {
  if (!client) {
    if (
      process.env.VERCEL &&
      (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN)
    )
      throw Error("Configure Turso before deploying.");
    client = createClient({
      url: process.env.TURSO_DATABASE_URL || "file:folio.db",
      authToken: process.env.TURSO_AUTH_TOKEN,
    });
  }
  return client;
}
// Parameterized statements keep the document API independent of the storage driver.
export const db = {
  prepare(sql: string) {
    return {
      bind(...values: unknown[]) {
        const statement = { sql, args: values as InValue[] };
        const execute = () => connect().execute(statement);
        return {
          statement,
          async first<T = Record<string, unknown>>() {
            return (await execute()).rows[0] as T | undefined;
          },
          async all<T>() {
            return { results: (await execute()).rows as T[] };
          },
          async run() {
            return { meta: { changes: (await execute()).rowsAffected } };
          },
        };
      },
    };
  },
  batch(rows: { statement: { sql: string; args: InValue[] } }[]) {
    return connect().batch(
      rows.map((row) => row.statement),
      "write",
    );
  },
};
