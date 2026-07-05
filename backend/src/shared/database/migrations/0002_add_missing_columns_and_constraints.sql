-- Fix schema drift: add missing enums, columns, and constraints
-- that exist in Drizzle schema but were omitted from 0000_wakeful_nightshade.sql

-- 1. Create merchant_role enum (missing from 0000)
DO $$ BEGIN
 CREATE TYPE "public"."merchant_role" AS ENUM('admin', 'merchant');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

-- 2. Add merchants.role column (missing from 0000)
ALTER TABLE "merchants" ADD COLUMN IF NOT EXISTS "role" "merchant_role" DEFAULT 'merchant' NOT NULL;
--> statement-breakpoint

-- 3. Add sessions.token_prefix column (missing from 0000)
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "token_prefix" varchar(16) NOT NULL DEFAULT '';
--> statement-breakpoint

-- 4. Add unique constraint on sessions.token_prefix
DO $$ BEGIN
 ALTER TABLE "sessions" ADD CONSTRAINT "sessions_token_prefix_unique" UNIQUE("token_prefix");
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

-- 5. Add index on sessions.token_prefix
CREATE INDEX IF NOT EXISTS "sessions_token_prefix_idx" ON "sessions" USING btree ("token_prefix");
--> statement-breakpoint

-- 6. Add products.summary column (missing from 0000)
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "summary" varchar(500);
--> statement-breakpoint

-- 7. Add products.view_count column (tracked in 0001 but may not be applied)
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "view_count" integer DEFAULT 0 NOT NULL;
