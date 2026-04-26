/*
  Warnings:

  - You are about to drop the `Product` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the column `passwordHash` on the `user` table. All the data in the column will be lost.
  - Added the required column `password_hash` to the `user` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "Product_name_idx";

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "Product";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_counter" (
    "product_id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "shift_no" INTEGER NOT NULL,
    "last_value" INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY ("product_id", "date", "shift_no"),
    CONSTRAINT "counter_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "counter_shift_no_fkey" FOREIGN KEY ("shift_no") REFERENCES "shift_def" ("shift_no") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_counter" ("date", "last_value", "product_id", "shift_no") SELECT "date", "last_value", "product_id", "shift_no" FROM "counter";
DROP TABLE "counter";
ALTER TABLE "new_counter" RENAME TO "counter";
CREATE TABLE "new_entry" (
    "entry_id" TEXT NOT NULL PRIMARY KEY,
    "product_id" TEXT NOT NULL,
    "operator_id" TEXT NOT NULL,
    "shift_no" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "batch_no" TEXT NOT NULL,
    "qr_data" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CREATED',
    "date_str" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "entry_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "entry_operator_id_fkey" FOREIGN KEY ("operator_id") REFERENCES "user" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "entry_shift_no_fkey" FOREIGN KEY ("shift_no") REFERENCES "shift_def" ("shift_no") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_entry" ("batch_no", "created_at", "date_str", "entry_id", "operator_id", "product_id", "qr_data", "quantity", "shift_no", "status", "updated_at") SELECT "batch_no", "created_at", "date_str", "entry_id", "operator_id", "product_id", "qr_data", "quantity", "shift_no", "status", "updated_at" FROM "entry";
DROP TABLE "entry";
ALTER TABLE "new_entry" RENAME TO "entry";
CREATE INDEX "entry_product_id_shift_no_idx" ON "entry"("product_id", "shift_no");
CREATE INDEX "entry_operator_id_idx" ON "entry"("operator_id");
CREATE INDEX "entry_date_str_idx" ON "entry"("date_str");
CREATE INDEX "entry_batch_no_idx" ON "entry"("batch_no");
CREATE TABLE "new_user" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'OPERATOR',
    "password_hash" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_user" ("created_at", "id", "is_active", "name", "role") SELECT "created_at", "id", "is_active", "name", "role" FROM "user";
DROP TABLE "user";
ALTER TABLE "new_user" RENAME TO "user";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "product_name_idx" ON "product"("name");
