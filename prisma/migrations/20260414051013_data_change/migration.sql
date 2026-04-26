/*
  Warnings:

  - You are about to drop the `Counter` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Entry` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `User` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "Counter";
PRAGMA foreign_keys=on;

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "Entry";
PRAGMA foreign_keys=on;

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "User";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "shift_def" (
    "shift_no" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "label" TEXT NOT NULL,
    "start_hour" INTEGER NOT NULL,
    "end_hour" INTEGER NOT NULL
);

-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "entry" (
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
    CONSTRAINT "entry_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "entry_operator_id_fkey" FOREIGN KEY ("operator_id") REFERENCES "user" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "entry_shift_no_fkey" FOREIGN KEY ("shift_no") REFERENCES "shift_def" ("shift_no") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "counter" (
    "product_id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "shift_no" INTEGER NOT NULL,
    "last_value" INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY ("product_id", "date", "shift_no"),
    CONSTRAINT "counter_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "counter_shift_no_fkey" FOREIGN KEY ("shift_no") REFERENCES "shift_def" ("shift_no") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "entry_product_id_shift_no_idx" ON "entry"("product_id", "shift_no");

-- CreateIndex
CREATE INDEX "entry_operator_id_idx" ON "entry"("operator_id");

-- CreateIndex
CREATE INDEX "entry_date_str_idx" ON "entry"("date_str");

-- CreateIndex
CREATE INDEX "entry_batch_no_idx" ON "entry"("batch_no");
