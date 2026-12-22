CREATE TABLE "support_messages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "receipt_digest" varchar(64) NOT NULL UNIQUE,
  "topic" varchar(20) NOT NULL,
  "question" varchar(1000) NOT NULL,
  "reply" varchar(1500),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "answered_at" timestamp with time zone,
  CONSTRAINT "support_topic_check" CHECK ("topic" IN ('login', 'catalog', 'orders', 'privacy', 'other')),
  CONSTRAINT "support_reply_check" CHECK (("reply" IS NULL) = ("answered_at" IS NULL))
);
--> statement-breakpoint
CREATE INDEX "support_messages_inbox_idx" ON "support_messages" ("answered_at", "created_at", "id");
