-- Phase 9: SaaS identity model — users, merchant_members, session user_id

DO $$ BEGIN
 CREATE TYPE "public"."platform_role" AS ENUM('none', 'super_admin', 'support');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

DO $$ BEGIN
 CREATE TYPE "public"."member_role" AS ENUM('owner', 'editor', 'viewer');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

DROP TABLE IF EXISTS "users" CASCADE;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone" varchar(32) NOT NULL,
	"display_name" varchar(120),
	"platform_role" "platform_role" DEFAULT 'none' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_phone_unique" UNIQUE("phone")
);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "users_phone_idx" ON "users" USING btree ("phone");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "merchant_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"merchant_id" uuid NOT NULL,
	"role" "member_role" DEFAULT 'owner' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

DO $$ BEGIN
 ALTER TABLE "merchant_members" ADD CONSTRAINT "merchant_members_user_id_users_id_fk"
   FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

DO $$ BEGIN
 ALTER TABLE "merchant_members" ADD CONSTRAINT "merchant_members_merchant_id_merchants_id_fk"
   FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "merchant_members_user_merchant_unique"
  ON "merchant_members" USING btree ("user_id", "merchant_id");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "merchant_members_user_id_idx" ON "merchant_members" USING btree ("user_id");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "merchant_members_merchant_id_idx" ON "merchant_members" USING btree ("merchant_id");
--> statement-breakpoint

ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "user_id" uuid;
--> statement-breakpoint

-- Migrate merchants → users + merchant_members
INSERT INTO "users" ("id", "phone", "display_name", "platform_role", "is_active", "created_at", "updated_at")
SELECT
  gen_random_uuid(),
  m."phone",
  m."display_name",
  CASE WHEN m."role" = 'admin' THEN 'super_admin'::"platform_role" ELSE 'none'::"platform_role" END,
  m."is_active",
  m."created_at",
  m."updated_at"
FROM "merchants" m
ON CONFLICT ("phone") DO NOTHING;
--> statement-breakpoint

INSERT INTO "merchant_members" ("user_id", "merchant_id", "role")
SELECT u."id", m."id", 'owner'::"member_role"
FROM "merchants" m
JOIN "users" u ON u."phone" = m."phone"
ON CONFLICT DO NOTHING;
--> statement-breakpoint

UPDATE "sessions" s
SET "user_id" = u."id"
FROM "merchants" m
JOIN "users" u ON u."phone" = m."phone"
WHERE s."merchant_id" = m."id" AND s."user_id" IS NULL;
--> statement-breakpoint

DO $$ BEGIN
 ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk"
   FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "sessions_user_id_idx" ON "sessions" USING btree ("user_id");
--> statement-breakpoint

ALTER TABLE "merchants" DROP COLUMN IF EXISTS "role";
--> statement-breakpoint

DROP TYPE IF EXISTS "merchant_role";