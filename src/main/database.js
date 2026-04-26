import "dotenv/config";
import { createRequire } from "module";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const require = createRequire(import.meta.url);
const { PrismaClient } = require("../../generated/prisma/client.js");
const connectionString = `${process.env.DATABASE_URL}`;
console.log(connectionString);

const adapter = new PrismaBetterSqlite3({ url: connectionString });
const prisma = new PrismaClient({ adapter });

export { prisma };