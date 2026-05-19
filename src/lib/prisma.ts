import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { PrismaClient } from "@prisma/client";

const databaseUrl = process.env.DATABASE_URL ?? "file:D:/fitness-tracker/data/fitness.db";
const sqlitePath = databaseUrl.replace(/^file:/, "");

if (/^[A-Za-z]:\//.test(sqlitePath)) {
  mkdirSync(dirname(sqlitePath), { recursive: true });
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
