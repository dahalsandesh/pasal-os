/**
 * Backend HTTP server entrypoint managing graceful PostgreSQL PubSub & Prisma teardown.
 */
import { getEnv } from "./config/env.js";
import { prisma } from "./lib/prisma.js";
import { startPubSub, stopPubSub } from "./lib/pubsub.js";
import { buildApp } from "./app.js";

async function main(): Promise<void> {
  const env = getEnv();
  await startPubSub();
  const app = await buildApp();

  const shutdown = async () => {
    await app.close();
    await stopPubSub();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await app.listen({ port: env.PORT, host: "0.0.0.0" });
}

main().catch((err) => {
  console.error("Failed to start PasalOS backend:", err);
  process.exit(1);
});
