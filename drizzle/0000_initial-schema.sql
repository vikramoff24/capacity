CREATE TYPE "public"."leave_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."state_category" AS ENUM('not_started', 'in_progress', 'done', 'removed');--> statement-breakpoint
CREATE TYPE "public"."work_item_source" AS ENUM('manual', 'azure_devops', 'excel');--> statement-breakpoint
CREATE TABLE "allocations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"work_item_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"pinned_pct" numeric(6, 2),
	"start_date" date,
	"end_date" date,
	CONSTRAINT "allocations_work_item_id_person_id_unique" UNIQUE("work_item_id","person_id"),
	CONSTRAINT "allocations_dates_ordered" CHECK ("allocations"."end_date" >= "allocations"."start_date"),
	CONSTRAINT "allocations_pinned_pct_non_negative" CHECK ("allocations"."pinned_pct" >= 0)
);
--> statement-breakpoint
CREATE TABLE "daily_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"person_id" uuid NOT NULL,
	"date" date NOT NULL,
	"available" numeric(6, 2) NOT NULL,
	"load" numeric(6, 2) NOT NULL,
	"leave" numeric(6, 2) NOT NULL,
	"is_overloaded" boolean NOT NULL,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "daily_snapshots_person_id_date_unique" UNIQUE("person_id","date")
);
--> statement-breakpoint
CREATE TABLE "holiday_calendars" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "holidays" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"calendar_id" uuid NOT NULL,
	"date" date NOT NULL,
	"name" text NOT NULL,
	"is_half_day" boolean DEFAULT false NOT NULL,
	CONSTRAINT "holidays_calendar_id_date_unique" UNIQUE("calendar_id","date")
);
--> statement-breakpoint
CREATE TABLE "leaves" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"person_id" uuid NOT NULL,
	"from_date" date NOT NULL,
	"to_date" date NOT NULL,
	"is_half_first_day" boolean DEFAULT false NOT NULL,
	"is_half_last_day" boolean DEFAULT false NOT NULL,
	"type" text NOT NULL,
	"status" "leave_status" NOT NULL,
	"note" text,
	CONSTRAINT "leaves_dates_ordered" CHECK ("leaves"."to_date" >= "leaves"."from_date")
);
--> statement-breakpoint
CREATE TABLE "organisations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"clerk_org_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organisations_clerk_org_id_unique" UNIQUE("clerk_org_id")
);
--> statement-breakpoint
CREATE TABLE "people" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"team_id" uuid NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"role" text,
	"skills" text[] DEFAULT '{}'::text[] NOT NULL,
	"capacity_pct" integer DEFAULT 100 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"ado_identity" text,
	CONSTRAINT "people_capacity_pct_range" CHECK ("people"."capacity_pct" between 0 and 100)
);
--> statement-breakpoint
CREATE TABLE "state_mappings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"raw_state" text NOT NULL,
	"category" "state_category" NOT NULL,
	CONSTRAINT "state_mappings_organisation_id_raw_state_unique" UNIQUE("organisation_id","raw_state")
);
--> statement-breakpoint
CREATE TABLE "teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"timezone" text DEFAULT 'Asia/Kolkata' NOT NULL,
	"working_weekdays" integer[] DEFAULT '{1,2,3,4,5}'::integer[] NOT NULL,
	"hours_per_day" numeric(6, 2) DEFAULT 8 NOT NULL,
	"holiday_calendar_id" uuid,
	"skills" text[] DEFAULT '{}'::text[] NOT NULL,
	CONSTRAINT "teams_hours_per_day_positive" CHECK ("teams"."hours_per_day" > 0),
	CONSTRAINT "teams_working_weekdays_range" CHECK ("teams"."working_weekdays" <@ '{0,1,2,3,4,5,6}'::integer[])
);
--> statement-breakpoint
CREATE TABLE "user_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"clerk_user_id" text NOT NULL,
	"is_reduced_motion" boolean DEFAULT false NOT NULL,
	CONSTRAINT "user_settings_organisation_id_clerk_user_id_unique" UNIQUE("organisation_id","clerk_user_id")
);
--> statement-breakpoint
CREATE TABLE "work_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"team_id" uuid NOT NULL,
	"source" "work_item_source" DEFAULT 'manual' NOT NULL,
	"external_id" text,
	"url" text,
	"title" text NOT NULL,
	"type" text NOT NULL,
	"raw_state" text NOT NULL,
	"state_category" "state_category" NOT NULL,
	"start_date" date,
	"end_date" date,
	"remaining_days" numeric(6, 2),
	"estimate_days" numeric(6, 2),
	"parent_title" text,
	"parent_url" text,
	"notes" text,
	"is_missing_from_last_import" boolean DEFAULT false NOT NULL,
	CONSTRAINT "work_items_organisation_id_source_external_id_unique" UNIQUE("organisation_id","source","external_id"),
	CONSTRAINT "work_items_dates_ordered" CHECK ("work_items"."end_date" >= "work_items"."start_date"),
	CONSTRAINT "work_items_remaining_days_non_negative" CHECK ("work_items"."remaining_days" >= 0),
	CONSTRAINT "work_items_estimate_days_non_negative" CHECK ("work_items"."estimate_days" >= 0)
);
--> statement-breakpoint
ALTER TABLE "allocations" ADD CONSTRAINT "allocations_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "allocations" ADD CONSTRAINT "allocations_work_item_id_work_items_id_fk" FOREIGN KEY ("work_item_id") REFERENCES "public"."work_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "allocations" ADD CONSTRAINT "allocations_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_snapshots" ADD CONSTRAINT "daily_snapshots_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_snapshots" ADD CONSTRAINT "daily_snapshots_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "holiday_calendars" ADD CONSTRAINT "holiday_calendars_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "holidays" ADD CONSTRAINT "holidays_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "holidays" ADD CONSTRAINT "holidays_calendar_id_holiday_calendars_id_fk" FOREIGN KEY ("calendar_id") REFERENCES "public"."holiday_calendars"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leaves" ADD CONSTRAINT "leaves_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leaves" ADD CONSTRAINT "leaves_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "people" ADD CONSTRAINT "people_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "people" ADD CONSTRAINT "people_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "state_mappings" ADD CONSTRAINT "state_mappings_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teams" ADD CONSTRAINT "teams_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teams" ADD CONSTRAINT "teams_holiday_calendar_id_holiday_calendars_id_fk" FOREIGN KEY ("holiday_calendar_id") REFERENCES "public"."holiday_calendars"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_items" ADD CONSTRAINT "work_items_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_items" ADD CONSTRAINT "work_items_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "allocations_organisation_id_person_id_index" ON "allocations" USING btree ("organisation_id","person_id");--> statement-breakpoint
CREATE INDEX "allocations_person_id_index" ON "allocations" USING btree ("person_id");--> statement-breakpoint
CREATE INDEX "daily_snapshots_organisation_id_person_id_date_index" ON "daily_snapshots" USING btree ("organisation_id","person_id","date");--> statement-breakpoint
CREATE INDEX "holiday_calendars_organisation_id_index" ON "holiday_calendars" USING btree ("organisation_id");--> statement-breakpoint
CREATE INDEX "holidays_organisation_id_calendar_id_date_index" ON "holidays" USING btree ("organisation_id","calendar_id","date");--> statement-breakpoint
CREATE INDEX "leaves_organisation_id_person_id_from_date_index" ON "leaves" USING btree ("organisation_id","person_id","from_date");--> statement-breakpoint
CREATE INDEX "leaves_person_id_index" ON "leaves" USING btree ("person_id");--> statement-breakpoint
CREATE INDEX "people_organisation_id_team_id_index" ON "people" USING btree ("organisation_id","team_id");--> statement-breakpoint
CREATE INDEX "people_team_id_index" ON "people" USING btree ("team_id");--> statement-breakpoint
CREATE INDEX "teams_organisation_id_index" ON "teams" USING btree ("organisation_id");--> statement-breakpoint
CREATE INDEX "teams_holiday_calendar_id_index" ON "teams" USING btree ("holiday_calendar_id");--> statement-breakpoint
CREATE INDEX "work_items_organisation_id_team_id_end_date_index" ON "work_items" USING btree ("organisation_id","team_id","end_date");--> statement-breakpoint
CREATE INDEX "work_items_team_id_index" ON "work_items" USING btree ("team_id");