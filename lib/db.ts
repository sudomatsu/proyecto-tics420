import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Managed Postgres (e.g. Aiven) often uses a cert chain Node rejects.
 * Recent `pg` also maps sslmode=require → verify-full, which breaks those hosts.
 * Normalize the URL and force TLS without CA verification for app runtime.
 */
function postgresConfig(connectionString: string) {
  const url = new URL(connectionString);
  url.searchParams.delete("sslmode");
  url.searchParams.delete("sslrootcert");
  url.searchParams.set("sslmode", "require");
  url.searchParams.set("uselibpqcompat", "true");

  return {
    connectionString: url.toString(),
    ssl: {
      rejectUnauthorized: false,
    },
    // Aiven/dev pools are small; give remote SSL handshakes enough time
    // so interactive transactions can start after long Claude calls.
    max: 5,
    connectionTimeoutMillis: 15_000,
    idleTimeoutMillis: 30_000,
  };
}

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }

  const adapter = new PrismaPg(postgresConfig(connectionString));
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/** Defaults for interactive txs (Prisma default maxWait is only 2s). */
export const TX_OPTIONS = { maxWait: 15_000, timeout: 30_000 } as const;

function isP2028(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code: string }).code === "P2028"
  );
}

/**
 * Interactive transaction with generous wait + one retry on P2028
 * (common after long AI calls when the pool must reconnect).
 */
export async function runTransaction<T>(
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  options: { maxWait?: number; timeout?: number } = TX_OPTIONS,
): Promise<T> {
  try {
    return await prisma.$transaction(fn, options);
  } catch (err) {
    if (!isP2028(err)) throw err;
    // Warm a connection, then retry once.
    await prisma.$queryRaw`SELECT 1`;
    return prisma.$transaction(fn, options);
  }
}
