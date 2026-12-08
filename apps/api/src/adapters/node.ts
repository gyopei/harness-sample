// 動かす場所ごとのアダプター: docs/adr/0004-api-framework.md
import { serve } from "@hono/node-server";
import { createApp } from "../http/app.ts";
import { loadConfig } from "../shared/config.ts";
import { createDatabase } from "../db/client.ts";

const config = loadConfig();
const database = createDatabase(config.databaseUrl);

serve(
  {
    fetch: createApp({ pingDatabase: database.ping }).fetch,
    port: config.port,
  },
  (info) => {
    console.log(`api: http://localhost:${info.port}`);
  },
);
