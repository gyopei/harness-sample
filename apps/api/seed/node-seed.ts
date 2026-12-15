import { createDatabase } from "../src/db/client.ts";
import { loadMigrationConfig } from "../src/shared/config.ts";
import { seedDatabase } from "./seed.ts";

const { databaseUrl } = loadMigrationConfig();
const database = createDatabase(databaseUrl);
try {
  const result = await seedDatabase(database.db);
  console.log(
    result === "seeded" ? "seed: 入れた" : "seed: 入れ済みなので飛ばした",
  );
} finally {
  await database.close();
}
