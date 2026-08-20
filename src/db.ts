import { PrismaClient } from "@prisma/client";

/**
 * A single shared Prisma client. In dev, `tsx watch` reloads modules, so we
 * stash the client on `globalThis` to avoid exhausting the connection pool
 * with a new client on every reload.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
