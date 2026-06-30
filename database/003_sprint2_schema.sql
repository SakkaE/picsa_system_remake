-- Add district_climate_details table
CREATE TABLE district_climate_details (
  id serial PRIMARY KEY,
  location_id integer NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  season_year integer NOT NULL,
  onset_doy integer,
  max_dry_spell_days integer,
  rainy_days integer,
  total_rainfall_mm double precision,
  UNIQUE (location_id, season_year)
);

-- Add outcome fields to decisions (if not already)
ALTER TABLE decisions ADD COLUMN IF NOT EXISTS season_outcome varchar(30);
ALTER TABLE decisions ADD COLUMN IF NOT EXISTS yield_estimate_tha double precision;
ALTER TABLE decisions ADD COLUMN IF NOT EXISTS outcome_notes text;
ALTER TABLE decisions ADD COLUMN IF NOT EXISTS outcome_recorded_at timestamp with time zone;

-- Ensure category column exists on crops
ALTER TABLE crops ADD COLUMN IF NOT EXISTS category varchar(50);
-- Populate categories for crops (already done in base, but ensure)