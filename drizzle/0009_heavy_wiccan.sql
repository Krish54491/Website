ALTER TABLE "users" ADD COLUMN "passkey_public_key" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "passkey_counter" bigint DEFAULT 0 NOT NULL;