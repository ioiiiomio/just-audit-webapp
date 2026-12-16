import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "services_reviews" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"author" varchar NOT NULL,
  	"rating" numeric
  );
  
  CREATE TABLE "services_reviews_locales" (
  	"role" varchar,
  	"text" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "services_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  ALTER TABLE "services" ADD COLUMN "hero_image_id" integer;
  ALTER TABLE "services_reviews" ADD CONSTRAINT "services_reviews_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "services_reviews_locales" ADD CONSTRAINT "services_reviews_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."services_reviews"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "services_rels" ADD CONSTRAINT "services_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "services_rels" ADD CONSTRAINT "services_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "services_reviews_order_idx" ON "services_reviews" USING btree ("_order");
  CREATE INDEX "services_reviews_parent_id_idx" ON "services_reviews" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "services_reviews_locales_locale_parent_id_unique" ON "services_reviews_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "services_rels_order_idx" ON "services_rels" USING btree ("order");
  CREATE INDEX "services_rels_parent_idx" ON "services_rels" USING btree ("parent_id");
  CREATE INDEX "services_rels_path_idx" ON "services_rels" USING btree ("path");
  CREATE INDEX "services_rels_media_id_idx" ON "services_rels" USING btree ("media_id");
  ALTER TABLE "services" ADD CONSTRAINT "services_hero_image_id_media_id_fk" FOREIGN KEY ("hero_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "services_hero_image_idx" ON "services" USING btree ("hero_image_id");`)

  // Slugs are now URL segments. Three were entered as full paths
  // ("/ru/services/it-audit"); keep the last segment, as the new slug hook does.
  await db.execute(sql`
   UPDATE "services"
      SET "slug" = lower(regexp_replace(regexp_replace("slug", '/+$', ''), '^.*/', ''))
    WHERE "slug" LIKE '%/%';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "services_reviews" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "services_reviews_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "services_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "services_reviews" CASCADE;
  DROP TABLE "services_reviews_locales" CASCADE;
  DROP TABLE "services_rels" CASCADE;
  ALTER TABLE "services" DROP CONSTRAINT "services_hero_image_id_media_id_fk";
  
  DROP INDEX "services_hero_image_idx";
  ALTER TABLE "services" DROP COLUMN "hero_image_id";`)
}
