CREATE TABLE "scores" (
	"user_id" uuid NOT NULL,
	"key" text NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"last_update" timestamp DEFAULT now(),
	CONSTRAINT "scores_user_id_key_pk" PRIMARY KEY("user_id","key"),
	CONSTRAINT "scores_score_non_negative" CHECK ("scores"."score" >= 0)
);
--> statement-breakpoint
ALTER TABLE "scores" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "scores" ADD CONSTRAINT "scores_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;