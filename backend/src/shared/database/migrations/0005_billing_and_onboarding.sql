-- Phase 10-12: Billing (plans, subscriptions, invoices) + onboarding flag

DO $$ BEGIN
 CREATE TYPE "public"."payment_provider" AS ENUM('MOCK', 'ZARINPAL');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

DO $$ BEGIN
 CREATE TYPE "public"."invoice_status" AS ENUM('PENDING', 'PAID', 'FAILED');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

DO $$ BEGIN
 CREATE TYPE "public"."subscription_status" AS ENUM('ACTIVE', 'PENDING', 'PAST_DUE', 'CANCELED');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

ALTER TABLE "merchants" ADD COLUMN IF NOT EXISTS "onboarding_completed_at" timestamp with time zone;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(32) NOT NULL,
	"name" varchar(120) NOT NULL,
	"price_monthly_toman" integer DEFAULT 0 NOT NULL,
	"product_limit" integer,
	"storage_limit_mb" integer,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plans_code_unique" UNIQUE("code")
);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "plans_code_idx" ON "plans" USING btree ("code");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "merchant_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"merchant_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"status" "subscription_status" DEFAULT 'ACTIVE' NOT NULL,
	"current_period_start" timestamp with time zone NOT NULL,
	"current_period_end" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

DO $$ BEGIN
 ALTER TABLE "merchant_subscriptions" ADD CONSTRAINT "merchant_subscriptions_merchant_id_merchants_id_fk"
   FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

DO $$ BEGIN
 ALTER TABLE "merchant_subscriptions" ADD CONSTRAINT "merchant_subscriptions_plan_id_plans_id_fk"
   FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "merchant_subscriptions_merchant_id_idx" ON "merchant_subscriptions" USING btree ("merchant_id");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "merchant_subscriptions_status_idx" ON "merchant_subscriptions" USING btree ("status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"merchant_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"subscription_id" uuid,
	"amount_toman" integer NOT NULL,
	"status" "invoice_status" DEFAULT 'PENDING' NOT NULL,
	"provider" "payment_provider" DEFAULT 'MOCK' NOT NULL,
	"provider_ref" varchar(128),
	"callback_ref" varchar(64),
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

DO $$ BEGIN
 ALTER TABLE "invoices" ADD CONSTRAINT "invoices_merchant_id_merchants_id_fk"
   FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

DO $$ BEGIN
 ALTER TABLE "invoices" ADD CONSTRAINT "invoices_plan_id_plans_id_fk"
   FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

DO $$ BEGIN
 ALTER TABLE "invoices" ADD CONSTRAINT "invoices_subscription_id_merchant_subscriptions_id_fk"
   FOREIGN KEY ("subscription_id") REFERENCES "public"."merchant_subscriptions"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "invoices_merchant_id_idx" ON "invoices" USING btree ("merchant_id");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "invoices_callback_ref_idx" ON "invoices" USING btree ("callback_ref");
--> statement-breakpoint

INSERT INTO "plans" ("code", "name", "price_monthly_toman", "product_limit", "storage_limit_mb", "sort_order")
VALUES
  ('free', 'رایگان', 0, 5, 50, 0),
  ('basic', 'پایه', 199000, 50, 500, 1),
  ('pro', 'حرفه‌ای', 499000, NULL, 5120, 2)
ON CONFLICT ("code") DO NOTHING;
--> statement-breakpoint

-- Assign free plan to existing merchants without subscription
INSERT INTO "merchant_subscriptions" ("merchant_id", "plan_id", "status", "current_period_start", "current_period_end")
SELECT m."id", p."id", 'ACTIVE', NOW(), NOW() + INTERVAL '100 years'
FROM "merchants" m
CROSS JOIN "plans" p
WHERE p."code" = 'free'
  AND NOT EXISTS (
    SELECT 1 FROM "merchant_subscriptions" ms WHERE ms."merchant_id" = m."id" AND ms."status" = 'ACTIVE'
  );