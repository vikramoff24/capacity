ALTER TABLE "integration_connections" ALTER COLUMN "end_field" SET DEFAULT 'Custom.EndDate';--> statement-breakpoint
ALTER TABLE "integration_connections" DROP COLUMN "area_path";--> statement-breakpoint
ALTER TABLE "integration_connections" DROP COLUMN "use_iteration_dates";