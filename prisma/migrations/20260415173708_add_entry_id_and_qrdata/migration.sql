/*
  Warnings:

  - The primary key for the `entry` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - Added the required column `id` to the `entry` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_entry" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entry_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "operator_id" TEXT NOT NULL,
    "shift_no" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "qr_data" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'CREATED',
    "date_str" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "entry_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "entry_operator_id_fkey" FOREIGN KEY ("operator_id") REFERENCES "user" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "entry_shift_no_fkey" FOREIGN KEY ("shift_no") REFERENCES "shift_def" ("shift_no") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_entry" ("created_at", "date_str", "entry_id", "operator_id", "product_id", "qr_data", "quantity", "shift_no", "status", "updated_at") SELECT "created_at", "date_str", "entry_id", "operator_id", "product_id", "qr_data", "quantity", "shift_no", "status", "updated_at" FROM "entry";
DROP TABLE "entry";
ALTER TABLE "new_entry" RENAME TO "entry";
CREATE UNIQUE INDEX "entry_entry_id_key" ON "entry"("entry_id");
CREATE INDEX "entry_product_id_shift_no_idx" ON "entry"("product_id", "shift_no");
CREATE INDEX "entry_operator_id_idx" ON "entry"("operator_id");
CREATE INDEX "entry_date_str_idx" ON "entry"("date_str");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
