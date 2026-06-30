SET client_encoding = 'UTF8';

CREATE TABLE crop_advisories (
  id serial PRIMARY KEY,
  crop_name varchar(100) NOT NULL,
  rainfall_category varchar(20) NOT NULL CHECK (rainfall_category IN ('Below Normal','Normal','Above Normal')),
  advisory_text text NOT NULL,
  UNIQUE (crop_name, rainfall_category)
);

CREATE INDEX idx_crop_advisories ON crop_advisories (crop_name, rainfall_category);

CREATE TABLE yield_records (
  id serial PRIMARY KEY,
  farmer_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  crop_name varchar(100) NOT NULL,
  season varchar(20) NOT NULL,
  actual_yield_kg double precision,
  yield_category varchar(20) CHECK (yield_category IN ('Poor','Fair','Good','Excellent')),
  rainfall_actual_mm double precision,
  notes text,
  recorded_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX idx_yield_records ON yield_records (farmer_id, season);

-- Seed 51 expert advisories (17 crops × 3 categories)
INSERT INTO crop_advisories (crop_name, rainfall_category, advisory_text) VALUES
-- Maize
('Maize','Below Normal','Maize under Below Normal rainfall: Choose early-maturing varieties (e.g., SC 403). Practice conservation agriculture with minimum tillage. Use zai pits to concentrate moisture. Apply 50 kg N/ha at planting and top-dress after first rains.'),
('Maize','Normal','Maize under Normal rainfall: Use recommended varieties (e.g., SC 513). Apply 100 kg N/ha split: 50 at planting, 50 at knee-high. Weed control is critical. Harvest at physiological maturity.'),
('Maize','Above Normal','Maize under Above Normal rainfall: Avoid waterlogging by ensuring drainage. Use varieties tolerant to moisture stress (e.g., SC 507). Apply 80 kg N/ha split. Watch for leaf blight and apply fungicide if needed.'),
-- Common Bean
('Common Bean','Below Normal','Common bean under Below Normal: Choose drought-tolerant varieties (e.g., NUA 45). Plant at onset of rains. Use 30 kg P/ha and 20 kg N/ha. Mulch to conserve moisture.'),
('Common Bean','Normal','Common bean under Normal: Plant certified seed. Apply 40 kg P/ha and 25 kg N/ha. Control bean fly and rust. Harvest when pods dry to avoid shattering.'),
('Common Bean','Above Normal','Common bean under Above Normal: Ensure good drainage to prevent root rot. Apply 30 kg P/ha. Monitor for angular leaf spot. Harvest timely.'),
-- Soybean
('Soybean','Below Normal','Soybean under Below Normal: Use early-maturing varieties (e.g., Namsoy). Inoculate seed with rhizobia. Apply 30 kg P/ha and 20 kg K/ha. Plant in furrows to capture moisture.'),
('Soybean','Normal','Soybean under Normal: Use improved varieties. Inoculate seed. Apply 60 kg P/ha and 40 kg K/ha. Control weeds early. Harvest at yellow pod stage.'),
('Soybean','Above Normal','Soybean under Above Normal: Ensure drainage. Apply 50 kg P/ha. Monitor for frogeye leaf spot. Use fungicide if needed.'),
-- Groundnut
('Groundnut','Below Normal','Groundnut under Below Normal: Choose drought-tolerant varieties (e.g., CG 7). Apply 20 kg P/ha. Plant at 75 cm row spacing. Use gypsum to avoid pod rot.'),
('Groundnut','Normal','Groundnut under Normal: Use improved varieties. Apply 30 kg P/ha. Lime if soil pH < 5.5. Control leaf spots.'),
('Groundnut','Above Normal','Groundnut under Above Normal: Ensure drainage to avoid aflatoxin. Apply 25 kg P/ha. Monitor for rosette disease. Use appropriate insecticides.'),
-- Sorghum
('Sorghum','Below Normal','Sorghum under Below Normal: Use drought-tolerant varieties (e.g., Sima). Plant early. Apply 30 kg N/ha. Use row spacing 75 cm.'),
('Sorghum','Normal','Sorghum under Normal: Use improved varieties. Apply 60 kg N/ha. Control Striga through hand pulling and crop rotation.'),
('Sorghum','Above Normal','Sorghum under Above Normal: Avoid waterlogging. Apply 50 kg N/ha. Monitor for shoot fly. Use insecticides as needed.'),
-- Cassava
('Cassava','Below Normal','Cassava under Below Normal: Use drought-tolerant varieties (e.g., CH 1). Plant at onset of rains. Apply 20 kg P/ha. Harvest after 10-12 months.'),
('Cassava','Normal','Cassava under Normal: Use improved varieties. Apply 30 kg P/ha and 50 kg K/ha. Control weeds during early growth. Harvest at 12 months.'),
('Cassava','Above Normal','Cassava under Above Normal: Ensure drainage to prevent root rot. Apply 25 kg P/ha. Monitor for cassava mosaic disease and use clean planting material.'),
-- Sweet Potato
('Sweet Potato','Below Normal','Sweet Potato under Below Normal: Use drought-tolerant varieties (e.g., K150). Plant on ridges. Apply 20 kg P/ha. Harvest at 4-5 months.'),
('Sweet Potato','Normal','Sweet Potato under Normal: Use improved varieties. Apply 30 kg P/ha. Control weevils through crop rotation and clean planting.'),
('Sweet Potato','Above Normal','Sweet Potato under Above Normal: Ensure drainage to prevent rot. Apply 25 kg P/ha. Harvest timely to avoid sprouting.'),
-- Pigeon Pea
('Pigeon Pea','Below Normal','Pigeon Pea under Below Normal: Use early-maturing varieties (e.g., ICEAP 00040). Plant at 1 m spacing. Apply 20 kg P/ha. Intercrop with cereals.'),
('Pigeon Pea','Normal','Pigeon Pea under Normal: Use improved varieties. Apply 30 kg P/ha. Control pod borer using neem extract. Harvest when pods mature.'),
('Pigeon Pea','Above Normal','Pigeon Pea under Above Normal: Avoid waterlogging. Apply 25 kg P/ha. Monitor for wilt disease. Use resistant varieties.'),
-- Cowpea
('Cowpea','Below Normal','Cowpea under Below Normal: Use drought-tolerant varieties (e.g., Mwinba). Plant at 60 cm row spacing. Apply 20 kg P/ha. Inoculate with rhizobia.'),
('Cowpea','Normal','Cowpea under Normal: Use improved varieties. Apply 30 kg P/ha. Control aphids and thrips. Harvest at dry pod stage.'),
('Cowpea','Above Normal','Cowpea under Above Normal: Ensure drainage. Apply 25 kg P/ha. Monitor for fungal diseases. Use fungicides if necessary.'),
-- Pearl Millet
('Pearl Millet','Below Normal','Pearl Millet under Below Normal: Use drought-tolerant varieties (e.g., Okashana). Plant early. Apply 30 kg N/ha. Use wide row spacing.'),
('Pearl Millet','Normal','Pearl Millet under Normal: Use improved varieties. Apply 60 kg N/ha. Control Striga and weeds. Harvest at maturity.'),
('Pearl Millet','Above Normal','Pearl Millet under Above Normal: Avoid waterlogging. Apply 50 kg N/ha. Monitor for downy mildew. Use resistant varieties.'),
-- Finger Millet
('Finger Millet','Below Normal','Finger Millet under Below Normal: Use drought-tolerant varieties (e.g., P224). Plant at onset. Apply 20 kg N/ha. Use row planting.'),
('Finger Millet','Normal','Finger Millet under Normal: Use improved varieties. Apply 40 kg N/ha. Control blast disease. Harvest at full maturity.'),
('Finger Millet','Above Normal','Finger Millet under Above Normal: Ensure drainage. Apply 30 kg N/ha. Monitor for head smut. Use fungicides.'),
-- Rice
('Rice','Below Normal','Rice under Below Normal: Rice requires high rainfall; below normal is risky. Consider alternative crops. If planting, use early-maturing varieties and supplementary irrigation.'),
('Rice','Normal','Rice under Normal: Use improved varieties (e.g., NERICA). Apply 60 kg N/ha and 30 kg P/ha. Maintain water depth of 5-10 cm. Control weeds and pests.'),
('Rice','Above Normal','Rice under Above Normal: Ensure good drainage to prevent flooding. Use varieties with lodging resistance. Apply 50 kg N/ha. Watch for blast disease.'),
-- Tobacco
('Tobacco','Below Normal','Tobacco under Below Normal: Use drought-tolerant varieties. Plant early. Apply 40 kg N/ha and 30 kg P/ha. Mulch to conserve moisture.'),
('Tobacco','Normal','Tobacco under Normal: Use improved varieties. Apply 80 kg N/ha and 40 kg P/ha. Control aphids and caterpillars. Cure properly.'),
('Tobacco','Above Normal','Tobacco under Above Normal: Ensure drainage to prevent root rot. Apply 60 kg N/ha. Monitor for leaf diseases. Use fungicides.'),
-- Cotton
('Cotton','Below Normal','Cotton under Below Normal: Use early-maturing varieties. Plant at onset. Apply 30 kg N/ha and 20 kg P/ha. Use spacing 80 cm.'),
('Cotton','Normal','Cotton under Normal: Use improved varieties. Apply 60 kg N/ha and 30 kg P/ha. Control bollworms with insecticides. Harvest at boll opening.'),
('Cotton','Above Normal','Cotton under Above Normal: Ensure drainage. Apply 50 kg N/ha. Monitor for alternaria leaf spot. Use fungicides.'),
-- Tomato
('Tomato','Below Normal','Tomato under Below Normal: Use drought-tolerant varieties. Irrigate if possible. Apply 40 kg N/ha and 30 kg P/ha. Mulch heavily.'),
('Tomato','Normal','Tomato under Normal: Use improved varieties. Apply 60 kg N/ha and 40 kg P/ha. Staking and pruning. Control late blight.'),
('Tomato','Above Normal','Tomato under Above Normal: Ensure drainage to prevent root rot. Apply 50 kg N/ha. Monitor for early blight. Use copper sprays.'),
-- Onion
('Onion','Below Normal','Onion under Below Normal: Use short-day varieties. Irrigate if possible. Apply 30 kg N/ha and 20 kg P/ha. Mulch.'),
('Onion','Normal','Onion under Normal: Use improved varieties. Apply 50 kg N/ha and 30 kg P/ha. Control thrips and downy mildew. Harvest when tops fall.'),
('Onion','Above Normal','Onion under Above Normal: Ensure drainage to prevent bulb rot. Apply 40 kg N/ha. Monitor for purple blotch. Use fungicides.'),
-- Sunflower
('Sunflower','Below Normal','Sunflower under Below Normal: Use drought-tolerant varieties. Plant early. Apply 20 kg N/ha and 20 kg P/ha. Use wider spacing.'),
('Sunflower','Normal','Sunflower under Normal: Use improved varieties. Apply 40 kg N/ha and 30 kg P/ha. Control head rot. Harvest when back of head turns yellow.'),
('Sunflower','Above Normal','Sunflower under Above Normal: Ensure drainage. Apply 30 kg N/ha. Monitor for Sclerotinia. Use resistant varieties.')
ON CONFLICT (crop_name, rainfall_category) DO NOTHING;

-- Ensure crop_advisories has indexes
CREATE INDEX IF NOT EXISTS idx_crop_advisories_lookup ON crop_advisories (crop_name, rainfall_category);