import IORedis, { type Redis } from "ioredis";
import { env } from "./env";

// BullMQ requires maxRetriesPerRequest = null on the connection.
const globalForRedis = globalThis as unknown as { redis?: Redis };

export const connection: Redis =
  globalForRedis.redis ??
  new IORedis(env.redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  });

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redis = connection;
}
