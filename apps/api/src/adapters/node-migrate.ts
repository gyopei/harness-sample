// マイグレーションを流す、Node.js のエントリー（just migrate）。api のエントリーとは分ける（docs/architecture/api.md#組み立て方）
import { loadConfig } from "../shared/config.ts";
import { migrateDatabase } from "../shared/db/migrate.ts";

const config = loadConfig();
await migrateDatabase(config.databaseUrl);
console.log("migrate: 済み");
