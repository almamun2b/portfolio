-- CreateEnum
CREATE TYPE "ContentKind" AS ENUM ('PROJECT', 'POST');

-- CreateTable
CREATE TABLE "SlugRedirect" (
    "kind" "ContentKind" NOT NULL,
    "from" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SlugRedirect_pkey" PRIMARY KEY ("kind","from")
);

-- CreateIndex
CREATE INDEX "SlugRedirect_kind_to_idx" ON "SlugRedirect"("kind", "to");
