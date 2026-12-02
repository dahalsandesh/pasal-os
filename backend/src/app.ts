/**
 * Fastify application factory registering CORS, JWT, OpenAPI docs (/api/docs/),
 * structured error handling, and all v1 domain routes.
 */
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import websocket from "@fastify/websocket";
import Fastify, { type FastifyInstance } from "fastify";
import { ZodError } from "zod";
import { getEnv } from "./config/env.js";
import { AppError } from "./lib/errors.js";
import { adminRoutes } from "./modules/admin/admin.routes.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { catalogRoutes } from "./modules/catalog/catalog.routes.js";
import { financeRoutes } from "./modules/finance/finance.routes.js";
import { inventoryRoutes } from "./modules/inventory/inventory.routes.js";
import { khataRoutes } from "./modules/khata/khata.routes.js";
import { salesRoutes } from "./modules/sales/sales.routes.js";
import { scannerRoutes } from "./modules/scanner/scanner.routes.js";
import { stockInRoutes } from "./modules/stock-in/stock-in.routes.js";
import { storeRoutes } from "./modules/store/store.routes.js";

export async function buildApp(): Promise<FastifyInstance> {
  const env = getEnv();
  const app = Fastify({ logger: env.NODE_ENV === "development" });

  await app.register(cors, {
    origin: env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN.split(","),
    credentials: true,
  });

  await app.register(jwt, { secret: env.JWT_ACCESS_SECRET });
  await app.register(websocket);

  await app.register(rateLimit, {
    max: env.NODE_ENV === "test" ? 2000 : 300,
    timeWindow: "1 minute",
  });

  await app.register(swagger, {
    openapi: {
      info: {
        title: "PasalOS ERP & Mobile POS API",
        version: "1.0.0",
        description: "Multi-tenant inventory, billing, FEFO pharmacy, and Khata API",
      },
      components: {
        securitySchemes: {
          bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
        },
      },
    },
  });

  await app.register(swaggerUi, {
    routePrefix: "/api/docs",
    uiConfig: { docExpansion: "list", deepLinking: true },
  });

  app.setErrorHandler((err, _request, reply) => {
    if (err instanceof AppError) {
      return reply.code(err.statusCode).send({
        error: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      });
    }
    if (err instanceof ZodError) {
      return reply.code(400).send({
        error: "VALIDATION_ERROR",
        message: err.issues[0]?.message ?? "Invalid request payload",
        issues: err.issues,
      });
    }
    app.log.error(err);
    return reply.code(500).send({ error: "INTERNAL_ERROR", message: "Unexpected server error" });
  });

  app.get("/health", async () => ({ service: "PasalOS API", status: "ok", version: "1.0.0" }));

  await app.register(
    async (v1) => {
      await v1.register(authRoutes);
      await v1.register(storeRoutes);
      await v1.register(catalogRoutes);
      await v1.register(inventoryRoutes);
      await v1.register(stockInRoutes);
      await v1.register(salesRoutes);
      await v1.register(khataRoutes);
      await v1.register(financeRoutes);
      await v1.register(scannerRoutes);
      await v1.register(adminRoutes);
    },
    { prefix: "/api/v1" },
  );

  return app;
}
