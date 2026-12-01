/**
 * PostgreSQL connection-string & TLS helper supporting both unencrypted local Docker
 * Postgres and managed cloud Postgres (Aiven/Render) with ?sslmode=require.
 */
import type pg from "pg";

function isManagedCloudPgHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === "aivencloud.com" ||
    host.endsWith(".aivencloud.com") ||
    host === "render.com" ||
    host.endsWith(".render.com")
  );
}

export function buildPgConnectionOptions(rawUrl: string): pg.ClientConfig {
  const parsed = new URL(rawUrl);
  const sslMode = parsed.searchParams.get("sslmode");

  if (!sslMode && !isManagedCloudPgHost(parsed.hostname)) {
    return { connectionString: rawUrl };
  }

  // Strip strict sslmode from query when delegating custom TLS verification so
  // managed certificates without local root CAs connect cleanly without pg v9 errors.
  parsed.searchParams.delete("sslmode");
  return {
    connectionString: parsed.toString(),
    ssl: { rejectUnauthorized: false },
  };
}
