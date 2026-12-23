ALTER TABLE "otp_challenges" ADD COLUMN "purpose" varchar(16) NOT NULL DEFAULT 'login';
--> statement-breakpoint
ALTER TABLE "otp_challenges" ADD CONSTRAINT "otp_challenges_purpose_check" CHECK ("purpose" IN ('login', 'signup'));