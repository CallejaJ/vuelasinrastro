// Applies lib/db/schema.sql to DATABASE_URL. Run with `npm run db:migrate`; safe to repeat.
import "dotenv/config";
import { readFile } from "node:fs/promises";
import { closeDb, db } from "@/lib/db/client";

async function main() {
  const schema = await readFile(new URL("../../lib/db/schema.sql", import.meta.url), "utf8");
  await db().unsafe(schema);
  console.log("Schema applied.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(closeDb);
