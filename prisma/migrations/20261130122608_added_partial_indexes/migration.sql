/*
  Warnings:

  - A unique constraint covering the columns `[slug]` on the table `roles` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[username]` on the table `users` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[email]` on the table `users` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "roles_slug_key";

-- DropIndex
DROP INDEX "users_email_key";

-- CreateIndex
CREATE UNIQUE INDEX "roles_slug_active_unique" ON "roles"("slug") WHERE ("deletedAt" IS NULL);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_active_unique" ON "users"("username") WHERE ("deletedAt" IS NULL);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_active_unique" ON "users"("email") WHERE ("deletedAt" IS NULL);
