-- Add view_count column to products table
ALTER TABLE "products" ADD COLUMN "view_count" integer DEFAULT 0 NOT NULL;
