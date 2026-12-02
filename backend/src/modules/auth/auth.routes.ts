/**
 * Auth HTTP endpoints for onboarding, login, token refresh, and profile lookup.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import {
  issueTokenBundle,
  loginUser,
  refreshAccessToken,
  registerOwnerWithStore,
} from "./auth.service.js";

const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1).max(120),
  phone: z.string().max(30).optional(),
  storeName: z.string().min(1).max(120),
  sector: z
    .enum(["PHARMACY", "GROCERY", "LIQUOR", "CAFE", "CLOTHING", "STATIONERY", "GENERAL"])
    .default("GENERAL"),
  storePhone: z.string().max(30).optional(),
  storeAddress: z.string().max(200).optional(),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const RefreshSchema = z.object({
  refreshToken: z.string().min(1),
});

export async function authRoutes(server: FastifyInstance): Promise<void> {
  const authRateLimit = {
    config: { rateLimit: { max: 40, timeWindow: "1 minute" } },
  };

  server.post("/auth/register/", authRateLimit, async (request, reply) => {
    const body = RegisterSchema.parse(request.body);
    const result = await registerOwnerWithStore(server, body);
    return reply.code(201).send(result);
  });

  server.post("/auth/login/", authRateLimit, async (request) => {
    const body = LoginSchema.parse(request.body);
    return loginUser(server, body.email, body.password);
  });

  server.post("/auth/refresh/", authRateLimit, async (request) => {
    const body = RefreshSchema.parse(request.body);
    return refreshAccessToken(server, body.refreshToken);
  });

  server.get("/auth/me/", { preHandler: [authenticate] }, async (request) => {
    const bundle = await issueTokenBundle(server, request.authUser!.userId);
    return { user: bundle.user, stores: bundle.stores };
  });
}
