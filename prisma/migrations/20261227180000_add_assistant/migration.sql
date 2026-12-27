-- CreateEnum
CREATE TYPE "ChatOutcome" AS ENUM ('ANSWERED', 'UNANSWERED', 'STOPPED', 'FAILED');

-- CreateTable
CREATE TABLE "ChatConversation" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChatConversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatTurn" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "outcome" "ChatOutcome" NOT NULL,
    "sources" JSONB NOT NULL DEFAULT '[]',
    "handedOver" BOOLEAN NOT NULL DEFAULT false,
    "rating" INTEGER,
    "model" TEXT,
    "promptVersion" TEXT NOT NULL,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "searchMs" INTEGER,
    "firstWordMs" INTEGER,
    "totalMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatTurn_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChatConversation_tokenHash_key" ON "ChatConversation"("tokenHash");

-- CreateIndex
CREATE INDEX "ChatConversation_lastMessageAt_idx" ON "ChatConversation"("lastMessageAt");

-- CreateIndex
CREATE INDEX "ChatConversation_expiresAt_idx" ON "ChatConversation"("expiresAt");

-- CreateIndex
CREATE INDEX "ChatTurn_conversationId_createdAt_idx" ON "ChatTurn"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "ChatTurn_createdAt_idx" ON "ChatTurn"("createdAt");

-- AddForeignKey
ALTER TABLE "ChatTurn" ADD CONSTRAINT "ChatTurn_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "ChatConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- The assistant's index: the site's published content, cut into passages.
--
-- It has a schema of its own, which Prisma doesn't look at: Prisma has no
-- vector type, and its next migration would drop the indexes below. It holds
-- nothing that can't be built again (Settings > Assistant > Update knowledge).
CREATE SCHEMA IF NOT EXISTS "assistant";

CREATE TABLE IF NOT EXISTS "assistant"."document" (
    "id" TEXT PRIMARY KEY,
    -- Facts about the owner and articles are searched apart.
    "kind" TEXT NOT NULL CHECK ("kind" IN ('fact', 'post')),
    "language" TEXT CHECK ("language" IN ('en', 'bn')),
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    -- Of everything the passages are made from. Unchanged: nothing to do.
    "content_hash" TEXT NOT NULL,
    -- The model behind the passages' vectors; NULL when they have none.
    "embedded_with" TEXT,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "assistant"."passage" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "document_id" TEXT NOT NULL REFERENCES "assistant"."document" ("id") ON DELETE CASCADE,
    "kind" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    -- Where in the document it stands: "Title > Section".
    "heading" TEXT NOT NULL,
    -- The page, with the section to jump to.
    "url" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    -- 'english' also keeps the words of other scripts, as they are written.
    "words" TSVECTOR NOT NULL GENERATED ALWAYS AS (
        setweight(to_tsvector('english', "heading"), 'A') ||
        setweight(to_tsvector('english', "content"), 'B')
    ) STORED,
    UNIQUE ("document_id", "position")
);

CREATE INDEX IF NOT EXISTS "passage_words_idx" ON "assistant"."passage" USING GIN ("words");

-- One row: who is updating the index, and how the last update went.
CREATE TABLE IF NOT EXISTS "assistant"."sync" (
    "id" BOOLEAN PRIMARY KEY DEFAULT true CHECK ("id"),
    "requested_at" TIMESTAMPTZ,
    "lease_until" TIMESTAMPTZ,
    "finished_at" TIMESTAMPTZ,
    "result" JSONB
);
INSERT INTO "assistant"."sync" ("id") VALUES (true) ON CONFLICT DO NOTHING;

-- Adds search by meaning if this database can do it, and says whether it can.
--
-- pgvector is not on every host, and `prisma migrate deploy` runs in every
-- build: a plain CREATE EXTENSION here could stop the whole site from being
-- built. This never fails. Without vectors the assistant searches by words, and
-- each update of the index calls this again, so installing pgvector later is
-- enough.
CREATE OR REPLACE FUNCTION "assistant"."enable_vectors"() RETURNS BOOLEAN
LANGUAGE plpgsql AS $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_attribute
        WHERE attrelid = 'assistant.passage'::regclass
          AND attname = 'embedding' AND NOT attisdropped
    ) THEN
        RETURN true;
    END IF;

    BEGIN
        CREATE EXTENSION IF NOT EXISTS vector;
        ALTER TABLE "assistant"."passage" ADD COLUMN "embedding" vector(768);
        -- One for each kind: a search is always within one, and an index over
        -- both would stop looking too early.
        CREATE INDEX "passage_fact_embedding_idx" ON "assistant"."passage"
            USING hnsw ("embedding" vector_cosine_ops) WHERE "kind" = 'fact';
        CREATE INDEX "passage_post_embedding_idx" ON "assistant"."passage"
            USING hnsw ("embedding" vector_cosine_ops) WHERE "kind" = 'post';
    EXCEPTION WHEN OTHERS THEN
        -- Undone as a whole: not installed, not allowed, or too old.
        RETURN false;
    END;
    RETURN true;
END;
$$;

SELECT "assistant"."enable_vectors"();
