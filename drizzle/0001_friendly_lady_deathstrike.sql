CREATE TABLE "creative_asset" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"name" text NOT NULL,
	"tags" text DEFAULT '' NOT NULL,
	"collection" text DEFAULT '' NOT NULL,
	"source" text DEFAULT 'upload' NOT NULL,
	"data" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "creative_job" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"instruction" text NOT NULL,
	"status" text NOT NULL,
	"asset_id" text,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "creative_project" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"name" text DEFAULT 'Untitled project' NOT NULL,
	"brief" text DEFAULT '' NOT NULL,
	"settings" jsonb NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "creative_version" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"label" text NOT NULL,
	"brief" text NOT NULL,
	"settings" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP TABLE "product" CASCADE;--> statement-breakpoint
ALTER TABLE "creative_asset" ADD CONSTRAINT "creative_asset_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "creative_job" ADD CONSTRAINT "creative_job_project_id_creative_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."creative_project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "creative_job" ADD CONSTRAINT "creative_job_asset_id_creative_asset_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."creative_asset"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "creative_project" ADD CONSTRAINT "creative_project_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "creative_version" ADD CONSTRAINT "creative_version_project_id_creative_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."creative_project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "creative_asset_owner_idx" ON "creative_asset" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "creative_job_project_idx" ON "creative_job" USING btree ("project_id","created_at");--> statement-breakpoint
CREATE INDEX "creative_project_owner_idx" ON "creative_project" USING btree ("owner_id","updated_at");--> statement-breakpoint
CREATE INDEX "creative_version_project_idx" ON "creative_version" USING btree ("project_id","created_at");