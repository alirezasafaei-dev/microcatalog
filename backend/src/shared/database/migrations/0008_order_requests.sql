DO $$ BEGIN
  CREATE TYPE "public"."order_request_status" AS ENUM ('pending', 'confirmed', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "order_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "merchant_id" uuid NOT NULL REFERENCES "merchants"("id") ON DELETE CASCADE,
  -- Keep the receipt and immutable item snapshot when a catalog item is removed.
  "product_id" uuid NOT NULL,
  "product_title" varchar(180) NOT NULL,
  "quantity" integer NOT NULL,
  "price_amount" bigint NOT NULL,
  "price_currency" varchar(3) NOT NULL,
  "contact_phone" varchar(13) NOT NULL,
  "idempotency_key" uuid NOT NULL,
  "tracking_code" varchar(32) NOT NULL UNIQUE,
  "status" "order_request_status" DEFAULT 'pending' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "decided_at" timestamp with time zone,
  CONSTRAINT "order_requests_quantity_check" CHECK ("quantity" BETWEEN 1 AND 99),
  CONSTRAINT "order_requests_price_check" CHECK ("price_amount" BETWEEN 1 AND 999999999999999 AND "price_currency" = 'IRR'),
  CONSTRAINT "order_requests_phone_check" CHECK ("contact_phone" ~ '^[+]989[0-9]{9}$'),
  CONSTRAINT "order_requests_decision_check" CHECK (("status" = 'pending') = ("decided_at" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "order_requests_merchant_intent_idx"
  ON "order_requests" ("merchant_id", "idempotency_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "order_requests_merchant_created_idx"
  ON "order_requests" ("merchant_id", "created_at", "id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "order_requests_product_created_idx"
  ON "order_requests" ("merchant_id", "product_id", "created_at");
