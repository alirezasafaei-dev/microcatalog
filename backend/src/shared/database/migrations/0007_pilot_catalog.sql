DO $$ BEGIN
 CREATE TYPE "public"."product_availability_status" AS ENUM('in_stock', 'out_of_stock', 'preorder');
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "availability_status" "product_availability_status" DEFAULT 'in_stock' NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "products_merchant_slug_idx" ON "products" USING btree ("merchant_id", "slug");
