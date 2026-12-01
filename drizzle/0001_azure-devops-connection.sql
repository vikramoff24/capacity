CREATE TYPE "public"."connection_status" AS ENUM('connected', 'expiring', 'stopped');--> statement-breakpoint
CREATE TYPE "public"."effort_unit" AS ENUM('hours', 'days');--> statement-breakpoint
CREATE TYPE "public"."integration_provider" AS ENUM('azure_devops');--> statement-breakpoint
CREATE TYPE "public"."sync_outcome" AS ENUM('ok', 'partial', 'failed');--> statement-breakpoint
CREATE TYPE "public"."sync_trigger" AS ENUM('schedule', 'manual');--> statement-breakpoint
CREATE TABLE "integration_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"team_id" uuid NOT NULL,
	"provider" "integration_provider" DEFAULT 'azure_devops' NOT NULL,
	"organization_url" text NOT NULL,
	"project" text NOT NULL,
	"area_path" text NOT NULL,
	"token_ciphertext" text NOT NULL,
	"token_iv" text NOT NULL,
	"token_tag" text NOT NULL,
	"token_last4" text NOT NULL,
	"token_expires_on" date NOT NULL,
	"effort_unit" "effort_unit" DEFAULT 'hours' NOT NULL,
	"start_field" text DEFAULT 'Microsoft.VSTS.Scheduling.StartDate' NOT NULL,
	"end_field" text DEFAULT 'Microsoft.VSTS.Scheduling.FinishDate' NOT NULL,
	"use_iteration_dates" boolean DEFAULT true NOT NULL,
	"status" "connection_status" DEFAULT 'connected' NOT NULL,
	"last_success_at" timestamp with time zone,
	"last_error_code" text,
	CONSTRAINT "integration_connections_organisation_id_team_id_provider_unique" UNIQUE("organisation_id","team_id","provider"),
	CONSTRAINT "integration_connections_token_last4_length" CHECK (char_length("integration_connections"."token_last4") <= 4)
);
--> statement-breakpoint
CREATE TABLE "sync_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"connection_id" uuid NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"trigger" "sync_trigger" NOT NULL,
	"outcome" "sync_outcome" NOT NULL,
	"created" integer DEFAULT 0 NOT NULL,
	"updated" integer DEFAULT 0 NOT NULL,
	"marked_missing" integer DEFAULT 0 NOT NULL,
	"skipped" integer DEFAULT 0 NOT NULL,
	"error_code" text,
	CONSTRAINT "sync_runs_counts_non_negative" CHECK ("sync_runs"."created" >= 0 and "sync_runs"."updated" >= 0 and "sync_runs"."marked_missing" >= 0 and "sync_runs"."skipped" >= 0),
	CONSTRAINT "sync_runs_finished_after_start" CHECK ("sync_runs"."finished_at" >= "sync_runs"."started_at")
);
--> statement-breakpoint
ALTER TABLE "integration_connections" ADD CONSTRAINT "integration_connections_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "integration_connections" ADD CONSTRAINT "integration_connections_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_runs" ADD CONSTRAINT "sync_runs_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_runs" ADD CONSTRAINT "sync_runs_connection_id_integration_connections_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."integration_connections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "integration_connections_team_id_index" ON "integration_connections" USING btree ("team_id");--> statement-breakpoint
CREATE INDEX "sync_runs_organisation_id_connection_id_started_at_index" ON "sync_runs" USING btree ("organisation_id","connection_id","started_at");--> statement-breakpoint
CREATE INDEX "sync_runs_connection_id_index" ON "sync_runs" USING btree ("connection_id");