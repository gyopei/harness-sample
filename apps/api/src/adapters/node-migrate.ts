import { loadMigrationConfig } from "../shared/config.ts";
import { migrateDatabase } from "../db/migrate.ts";

const config = loadMigrationConfig();
await migrateDatabase(config.databaseUrl);
console.log("migrate: 済み");
