if (
  process.env.VERCEL &&
  (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN)
)
  throw Error("Set both Turso environment variables in Vercel.");
import { createClient } from "@libsql/client";
import { readFileSync } from "node:fs";
const client = createClient({
  url: process.env.TURSO_DATABASE_URL || "file:folio.db",
  authToken: process.env.TURSO_AUTH_TOKEN,
});
for (const file of ["0000_documents", "0001_links"])
  await client.execute(readFileSync("drizzle/" + file + ".sql", "utf8"));
client.close();
