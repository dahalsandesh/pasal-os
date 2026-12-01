/**
 * Fastify JWT authentication hook supporting standard Authorization header
 * and optional `?token=` query parameter for EventSource SSE streams.
 */
import type { FastifyReply, FastifyRequest } from "fastify";
import { unauthorized } from "../lib/errors.js";

export interface AuthenticatedUser {
  userId: string;
  email: string;
  name: string;
}

declare module "fastify" {
  interface FastifyRequest {
    authUser?: AuthenticatedUser;
  }
}

export async function authenticate(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  const authHeader = request.headers.authorization;
  const query = request.query as { token?: string } | undefined;
  const rawToken =
    authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : query?.token?.trim();

  if (!rawToken) {
    throw unauthorized("Missing Bearer access token");
  }

  try {
    const payload = request.server.jwt.verify<AuthenticatedUser & { type?: string }>(rawToken);
    if (payload.type && payload.type !== "access") {
      throw unauthorized("Invalid token type");
    }
    request.authUser = {
      userId: payload.userId,
      email: payload.email,
      name: payload.name,
    };
  } catch {
    throw unauthorized("Invalid or expired access token");
  }
}
