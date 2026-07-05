-- Add attributes and seo columns to products table

ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "attributes" jsonb;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "seo" jsonb;
