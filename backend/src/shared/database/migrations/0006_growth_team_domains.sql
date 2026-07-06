-- Phase 14: Team invites, custom domains, team limits

DO $$ BEGIN
  CREATE TYPE "public"."invite_status" AS ENUM('pending', 'accepted', 'expired', 'revoked');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "public"."domain_status" AS ENUM('pending', 'verified', 'active', 'disabled');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "plans" ADD COLUMN IF NOT EXISTS "team_limit" integer;

UPDATE "plans" SET "team_limit" = 1 WHERE "code" = 'free' AND "team_limit" IS NULL;
UPDATE "plans" SET "team_limit" = 2 WHERE "code" = 'basic' AND "team_limit" IS NULL;
UPDATE "plans" SET "team_limit" = 5 WHERE "code" = 'pro' AND "team_limit" IS NULL;

CREATE TABLE IF NOT EXISTS "merchant_invites" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "merchant_id" uuid NOT NULL,
  "phone" varchar(32) NOT NULL,
  "role" "member_role" DEFAULT 'editor' NOT NULL,
  "invited_by_user_id" uuid NOT NULL,
  "status" "invite_status" DEFAULT 'pending' NOT NULL,
  "token_hash" varchar(128) NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "accepted_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "merchant_invites_merchant_phone_idx"
  ON "merchant_invites" USING btree ("merchant_id", "phone");
CREATE INDEX IF NOT EXISTS "merchant_invites_phone_status_idx"
  ON "merchant_invites" USING btree ("phone", "status");

DO $$ BEGIN
  ALTER TABLE "merchant_invites" ADD CONSTRAINT "merchant_invites_merchant_id_merchants_id_fk"
    FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  ALTER TABLE "merchant_invites" ADD CONSTRAINT "merchant_invites_invited_by_user_id_users_id_fk"
    FOREIGN KEY ("invited_by_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS "merchant_domains" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "merchant_id" uuid NOT NULL,
  "hostname" varchar(255) NOT NULL,
  "status" "domain_status" DEFAULT 'pending' NOT NULL,
  "verification_token" varchar(64) NOT NULL,
  "verified_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "merchant_domains_hostname_unique" UNIQUE("hostname")
);

CREATE INDEX IF NOT EXISTS "merchant_domains_merchant_id_idx"
  ON "merchant_domains" USING btree ("merchant_id");
CREATE INDEX IF NOT EXISTS "merchant_domains_hostname_idx"
  ON "merchant_domains" USING btree ("hostname");

DO $$ BEGIN
  ALTER TABLE "merchant_domains" ADD CONSTRAINT "merchant_domains_merchant_id_merchants_id_fk"
    FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;