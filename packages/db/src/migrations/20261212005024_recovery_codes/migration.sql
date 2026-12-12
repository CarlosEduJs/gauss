CREATE TABLE "recovery_code" (
	"id" text PRIMARY KEY,
	"code_hash" text NOT NULL UNIQUE,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "recovery_code_userId_idx" ON "recovery_code" ("user_id");--> statement-breakpoint
ALTER TABLE "recovery_code" ADD CONSTRAINT "recovery_code_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;