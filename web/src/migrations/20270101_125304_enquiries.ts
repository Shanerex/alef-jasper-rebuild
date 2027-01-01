import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_enquiries_status" AS ENUM('new', 'handled');
  CREATE TYPE "public"."enum_enquiries_notice_state" AS ENUM('pending', 'sending', 'sent', 'failed', 'logged');
  CREATE TYPE "public"."enum_enquiries_confirmation_state" AS ENUM('pending', 'sending', 'sent', 'failed', 'logged');
  CREATE TABLE "enquiries" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"email" varchar NOT NULL,
  	"message" varchar NOT NULL,
  	"phone" varchar,
  	"company" varchar,
  	"project_type" varchar,
  	"status" "enum_enquiries_status" DEFAULT 'new' NOT NULL,
  	"notes" varchar,
  	"ip_hash" varchar,
  	"notice_state" "enum_enquiries_notice_state" DEFAULT 'pending' NOT NULL,
  	"notice_attempts" numeric DEFAULT 0 NOT NULL,
  	"notice_next_attempt_at" timestamp(3) with time zone,
  	"notice_error" varchar,
  	"confirmation_state" "enum_enquiries_confirmation_state" DEFAULT 'pending' NOT NULL,
  	"confirmation_attempts" numeric DEFAULT 0 NOT NULL,
  	"confirmation_next_attempt_at" timestamp(3) with time zone,
  	"confirmation_error" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "enquiries_id" integer;
  CREATE INDEX "enquiries_status_idx" ON "enquiries" USING btree ("status");
  CREATE INDEX "enquiries_ip_hash_idx" ON "enquiries" USING btree ("ip_hash");
  CREATE INDEX "enquiries_notice_state_idx" ON "enquiries" USING btree ("notice_state");
  CREATE INDEX "enquiries_confirmation_state_idx" ON "enquiries" USING btree ("confirmation_state");
  CREATE INDEX "enquiries_updated_at_idx" ON "enquiries" USING btree ("updated_at");
  CREATE INDEX "enquiries_created_at_idx" ON "enquiries" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_enquiries_fk" FOREIGN KEY ("enquiries_id") REFERENCES "public"."enquiries"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_enquiries_id_idx" ON "payload_locked_documents_rels" USING btree ("enquiries_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "enquiries" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "enquiries" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_enquiries_fk";
  
  DROP INDEX "payload_locked_documents_rels_enquiries_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "enquiries_id";
  DROP TYPE "public"."enum_enquiries_status";
  DROP TYPE "public"."enum_enquiries_notice_state";
  DROP TYPE "public"."enum_enquiries_confirmation_state";`)
}
