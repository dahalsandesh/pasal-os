import { beforeAll, describe, expect, it } from "vitest";
import { sendTransactionalMail } from "../lib/mailer.js";
import { buildPgConnectionOptions } from "../lib/pg-ssl.js";
import { prisma } from "../lib/prisma.js";
import { createTestApp, registerFixture, resetDatabase } from "./helpers.js";

describe("Platform Superadmin, Deferred Email & Cloud TLS Config", () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  it("blocks regular owners from admin routes and empowers superadmin without email dependencies", async () => {
    const app = await createTestApp();
    const owner = await registerFixture(app, "shopkeeper@pasalos.np", "Shopkeeper Store", "GROCERY");

    const deniedRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/overview/",
      headers: { Authorization: `Bearer ${owner.token}` },
    });
    expect(deniedRes.statusCode).toBe(403);

    const admin = await registerFixture(app, "rootadmin@pasalos.np", "HQ Control", "GENERAL");
    await prisma.user.update({
      where: { email: "rootadmin@pasalos.np" },
      data: { isSuperadmin: true },
    });

    const overviewRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/overview/",
      headers: { Authorization: `Bearer ${admin.token}` },
    });
    expect(overviewRes.statusCode).toBe(200);
    expect(overviewRes.json().stores).toBeGreaterThanOrEqual(2);

    const tierRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/stores/${owner.storeId}/`,
      headers: { Authorization: `Bearer ${admin.token}` },
      payload: { planTier: "PRO" },
    });
    expect(tierRes.statusCode).toBe(200);
    expect(tierRes.json().planTier).toBe("PRO");

    const ownerUser = await prisma.user.findUniqueOrThrow({ where: { email: "shopkeeper@pasalos.np" } });
    const resetRes = await app.inject({
      method: "POST",
      url: `/api/v1/admin/users/${ownerUser.id}/reset-password/`,
      headers: { Authorization: `Bearer ${admin.token}` },
      payload: { newPassword: "NewPass@2026" },
    });
    expect(resetRes.statusCode).toBe(200);

    const mailStatus = await sendTransactionalMail({
      to: "owner@test.np",
      subject: "Deferred test",
      text: "Hello",
    });
    expect(mailStatus.deferred).toBe(true);

    const tlsOpts = buildPgConnectionOptions(
      "postgres://user:pass@db.aivencloud.com:24889/defaultdb?sslmode=require",
    );
    expect(tlsOpts.ssl).toEqual({ rejectUnauthorized: false });

    const spoofed = buildPgConnectionOptions(
      "postgres://user:pass@evil-aivencloud.com.attacker.tld:5432/db",
    );
    expect(spoofed.ssl).toBeUndefined();
    await app.close();
  });
});
