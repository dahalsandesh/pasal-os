/**
 * Barcode lookup endpoint under /api/v1/products/lookup/.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { ALL_STORE_ROLES, requireStoreRole } from "../../middleware/tenant-rbac.js";
import { lookupStoreBarcode } from "./catalog.service.js";

const LookupQuerySchema = z.object({
  barcode: z.string().min(1).max(128),
  external: z.enum(["true", "false"]).optional(),
});

export async function catalogRoutes(server: FastifyInstance): Promise<void> {
  server.get(
    "/products/lookup/",
    { preHandler: [authenticate, requireStoreRole(ALL_STORE_ROLES)] },
    async (request) => {
      const query = LookupQuerySchema.parse(request.query);
      const { storeId, sector, role } = request.tenant!;
      return lookupStoreBarcode({
        storeId,
        sector,
        role,
        barcode: query.barcode,
        allowExternal: query.external !== "false",
      });
    },
  );
}
