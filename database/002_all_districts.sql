-- Insert all 29 districts
INSERT INTO locations (district) VALUES
('Blantyre'),('Mzuzu'),('Zomba'),('Kasungu'),('Karonga'),('Balaka'),('Chikwawa'),('Dedza'),('Dowa'),
('Machinga'),('Mangochi'),('Mchinji'),('Mulanje'),('Mwanza'),('Nkhata Bay'),('Nkhotakota'),('Nsanje'),
('Ntcheu'),('Ntchisi'),('Phalombe'),('Rumphi'),('Thyolo'),('Chiradzulu'),('Chitipa'),('Likoma'),('Neno'),('Mzimba'),
('Lilongwe'),('Salima')
ON CONFLICT (district) DO NOTHING;

-- Insert climate data for all districts 1981-2024 (simplified)
INSERT INTO climate_data (location_id, year, annual_rainfall_mm)
SELECT l.id, years.year, 
  CASE 
    WHEN l.district IN ('Salima','Mangochi','Nkhotakota') THEN 800 + (random()*400)
    WHEN l.district IN ('Karonga','Chitipa') THEN 900 + (random()*300)
    WHEN l.district IN ('Mulanje','Thyolo','Chiradzulu') THEN 1000 + (random()*300)
    ELSE 700 + (random()*500)
  END
FROM locations l, generate_series(1981,2024) AS years(year)
ON CONFLICT (location_id, year) DO NOTHING;