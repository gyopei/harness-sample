import { createDatabase } from "../src/db/client.ts";
import { loadMigrationConfig } from "../src/shared/config.ts";
import { seedDatabase } from "./seed.ts";

const { databaseUrl } = loadMigrationConfig();
const database = createDatabase(databaseUrl);
try {
  const inserted = await seedDatabase(database.db);
  console.log(`seed: 記事を ${inserted} 件入れた（入れ済みの記事は飛ばした）`);
} finally {
  await database.close();
}
