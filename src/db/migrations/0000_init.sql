CREATE TABLE "listing_overrides" (
	"visitor_id" uuid NOT NULL,
	"listing_id" text NOT NULL,
	"changes" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "listing_overrides_visitor_id_listing_id_pk" PRIMARY KEY("visitor_id","listing_id")
);
--> statement-breakpoint
CREATE TABLE "listings" (
	"id" text PRIMARY KEY NOT NULL,
	"address" text NOT NULL,
	"city" text NOT NULL,
	"state" text NOT NULL,
	"zip" text NOT NULL,
	"property_type" text NOT NULL,
	"beds" integer NOT NULL,
	"baths" double precision NOT NULL,
	"sqft" integer NOT NULL,
	"year_built" integer NOT NULL,
	"lot_sqft" integer NOT NULL,
	"list_price" double precision,
	"arv_estimate" double precision,
	"repair_estimate" double precision,
	"rent_estimate_monthly" double precision,
	"days_listed" integer NOT NULL,
	"status" text NOT NULL,
	"source" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shortlist_items" (
	"visitor_id" uuid NOT NULL,
	"listing_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shortlist_items_visitor_id_listing_id_pk" PRIMARY KEY("visitor_id","listing_id")
);
--> statement-breakpoint
CREATE TABLE "visitor_settings" (
	"visitor_id" uuid PRIMARY KEY NOT NULL,
	"changes" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "listing_overrides" ADD CONSTRAINT "listing_overrides_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shortlist_items" ADD CONSTRAINT "shortlist_items_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;