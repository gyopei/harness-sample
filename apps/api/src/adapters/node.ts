import { serve } from "@hono/node-server";
import { pino } from "pino";
import { createApp } from "../http/app.ts";
import { loadConfig } from "../shared/config.ts";
import { createDatabase } from "../db/client.ts";

const config = loadConfig();
const database = createDatabase(config.databaseUrl);
const logger = pino();

serve(
  {
    fetch: createApp({
      pingDatabase: database.ping,
      db: database.db,
      appOrigin: config.appOrigin,
      logger,
    }).fetch,
    port: config.port,
  },
  (info) => {
    logger.info(`api: http://localhost:${info.port}`);
  },
);
