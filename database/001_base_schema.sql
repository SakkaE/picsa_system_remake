-- Core schema

CREATE TABLE locations (
  id serial PRIMARY KEY,
  district varchar(100) NOT NULL UNIQUE,
  region varchar(100),
  country varchar(100) DEFAULT 'Malawi'
);

CREATE TABLE users (
  id serial PRIMARY KEY,
  full_name varchar(150) NOT NULL,
  email varchar(255) UNIQUE,
  phone varchar(20),
  password_hash varchar(255) NOT NULL,
  role varchar(30) NOT NULL CHECK (role IN ('ADMIN','EXTENSION_OFFICER','FARMER')),
  location_id integer REFERENCES locations(id) ON DELETE SET NULL,
  officer_id integer REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE crops (
  id serial PRIMARY KEY,
  name varchar(100) NOT NULL UNIQUE,
  scientific_name varchar(150),
  category varchar(50),
  temp_range varchar(30),
  rainfall_range varchar(30),
  min_rain_mm double precision NOT NULL,
  ideal_rain_mm double precision,
  max_rain_mm double precision NOT NULL,
  water_req double precision,
  maturity_days integer,
  drought_tolerance varchar(20),
  yield_potential varchar(50),
  description text
);

CREATE TABLE climate_data (
  id serial PRIMARY KEY,
  location_id integer NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  year integer NOT NULL,
  annual_rainfall_mm double precision NOT NULL,
  tercile varchar(20),
  source varchar(50) DEFAULT 'historical_csv',
  UNIQUE (location_id, year)
);

CREATE TABLE forecasts (
  id serial PRIMARY KEY,
  location_id integer NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  target_season varchar(20) NOT NULL,
  below_normal_pct double precision NOT NULL,
  normal_pct double precision NOT NULL,
  above_normal_pct double precision NOT NULL,
  predicted_rainfall_mm double precision,
  predicted_class varchar(30),
  dryspell_risk varchar(20),
  dryspell_risk_prob double precision,
  onset_doy integer,
  used_real_model boolean NOT NULL DEFAULT false,
  generated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (location_id, target_season)
);

CREATE TABLE decisions (
  id serial PRIMARY KEY,
  farmer_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  season varchar(20) NOT NULL,
  reasoning text,
  season_outcome varchar(30),
  yield_estimate_tha double precision,
  outcome_notes text,
  outcome_recorded_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (farmer_id, season)
);

CREATE TABLE decision_crops (
  id serial PRIMARY KEY,
  decision_id integer NOT NULL REFERENCES decisions(id) ON DELETE CASCADE,
  crop_id integer NOT NULL REFERENCES crops(id) ON DELETE CASCADE,
  UNIQUE (decision_id, crop_id)
);

CREATE TABLE farmer_groups (
  id serial PRIMARY KEY,
  name varchar(150) NOT NULL,
  officer_id integer REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE advisories (
  id serial PRIMARY KEY,
  group_id integer NOT NULL REFERENCES farmer_groups(id) ON DELETE CASCADE,
  officer_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title varchar(255),
  body text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE ml_status (
  id serial PRIMARY KEY,
  is_trained boolean NOT NULL DEFAULT false,
  last_trained timestamp with time zone,
  accuracy_score varchar(20),
  model_path varchar(255),
  details jsonb,
  used_fallback boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE audit_logs (
  id serial PRIMARY KEY,
  action varchar(80) NOT NULL,
  actor varchar(150),
  details text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Insert initial 9 districts
INSERT INTO locations (district, region) VALUES
  ('Lilongwe', 'Central'),
  ('Salima', 'Central'),
  ('Blantyre', 'Southern'),
  ('Mzuzu', 'Northern'),
  ('Zomba', 'Southern'),
  ('Kasungu', 'Central'),
  ('Karonga', 'Northern'),
  ('Balaka', 'Southern'),
  ('Chikwawa', 'Southern')
ON CONFLICT (district) DO NOTHING;

-- Insert 30 crops
INSERT INTO crops (name, category, min_rain_mm, max_rain_mm, water_req, maturity_days, drought_tolerance, yield_potential) VALUES
('Maize','Staple',500,1200,500,120,'Moderate','3-5 t/ha'),
('Common Bean','Staple',400,900,400,90,'Low','1-2 t/ha'),
('Soybean','Staple',400,900,450,120,'Moderate','2-3 t/ha'),
('Groundnut','Staple',450,900,450,120,'Moderate','1-2 t/ha'),
('Cassava','Staple',600,1500,800,365,'High','10-20 t/ha'),
('Sweet Potato','Staple',400,1200,500,120,'High','5-10 t/ha'),
('Sorghum','Staple',300,800,350,120,'High','2-4 t/ha'),
('Pigeon Pea','Staple',350,800,350,180,'High','1-2 t/ha'),
('Cowpea','Legume',300,700,300,90,'High','0.5-1.5 t/ha'),
('Pearl Millet','Cereal',300,700,300,90,'High','1-2 t/ha'),
('Finger Millet','Cereal',400,800,350,120,'High','1-2 t/ha'),
('Rice','Cereal',800,2000,1000,120,'Low','3-5 t/ha'),
('Tobacco','Cash',500,1200,500,120,'Moderate','2-3 t/ha'),
('Cotton','Cash',500,1000,500,150,'Moderate','1-2 t/ha'),
('Tomato','Vegetable',400,1000,500,90,'Low','20-40 t/ha'),
('Onion','Vegetable',400,800,400,120,'Low','15-25 t/ha'),
('Sunflower','Oil',400,800,400,100,'Moderate','1-2 t/ha'),
('Potato','Vegetable',500,1200,600,90,'Low','15-30 t/ha'),
('Cabbage','Vegetable',400,1000,500,80,'Low','20-40 t/ha'),
('Chili','Cash',400,1000,400,120,'Moderate','1-2 t/ha'),
('Groundnut (improved)','Staple',450,900,450,120,'Moderate','2-3 t/ha'),
('Soybean (improved)','Staple',400,900,450,120,'Moderate','2-3 t/ha'),
('Cowpea (improved)','Legume',300,700,300,90,'High','1-2 t/ha'),
('Pigeon Pea (improved)','Staple',350,800,350,180,'High','1-2 t/ha'),
('Maize (improved)','Staple',500,1200,500,120,'Moderate','4-6 t/ha'),
('Sorghum (improved)','Staple',300,800,350,120,'High','2-4 t/ha'),
('Millet (finger)','Cereal',400,800,350,120,'High','1-2 t/ha'),
('Cassava (improved)','Staple',600,1500,800,365,'High','15-25 t/ha'),
('Sweet Potato (improved)','Staple',400,1200,500,120,'High','8-15 t/ha'),
('Rice (improved)','Cereal',800,2000,1000,120,'Low','4-6 t/ha')
ON CONFLICT (name) DO NOTHING;

-- Insert climate data for Lilongwe and Salima (1981-2024) – abbreviated for demo
INSERT INTO climate_data (location_id, year, annual_rainfall_mm, tercile)
SELECT l.id, years.year, 
  CASE 
    WHEN l.district = 'Lilongwe' THEN 750 + (random()*500)
    ELSE 850 + (random()*400)
  END,
  CASE 
    WHEN random() < 0.33 THEN 'Below Normal'
    WHEN random() < 0.67 THEN 'Normal'
    ELSE 'Above Normal'
  END
FROM locations l, generate_series(1981,2024) AS years(year)
WHERE l.district IN ('Lilongwe','Salima')
ON CONFLICT (location_id, year) DO NOTHING;

-- Seed initial users (password hashes will be updated by seed_users.py)
INSERT INTO users (full_name, email, password_hash, role, location_id) VALUES
('Admin User', 'admin@picsa.org', 'PENDING_HASH', 'ADMIN', NULL),
('Chikondi Banda', 'chikondi@picsa.org', 'PENDING_HASH', 'EXTENSION_OFFICER', (SELECT id FROM locations WHERE district='Lilongwe')),
('John Banda', 'john@picsa.org', 'PENDING_HASH', 'FARMER', (SELECT id FROM locations WHERE district='Lilongwe')),
('Mary Phiri', 'mary@picsa.org', 'PENDING_HASH', 'FARMER', (SELECT id FROM locations WHERE district='Salima'))
ON CONFLICT (email) DO NOTHING;

-- Set officer_id for farmers
UPDATE users SET officer_id = (SELECT id FROM users WHERE email='chikondi@picsa.org') WHERE email IN ('john@picsa.org','mary@picsa.org');