import os
import sys
import csv
import psycopg2
from psycopg2.extras import RealDictCursor
import dotenv

dotenv.load_dotenv()

def main():
    conn = psycopg2.connect(
        host=os.getenv('PGHOST', 'localhost'),
        port=os.getenv('PGPORT', '5432'),
        dbname=os.getenv('PGDATABASE', 'picsa'),
        user=os.getenv('PGUSER', 'postgres'),
        password=os.getenv('PGPASSWORD', '')
    )
    cur = conn.cursor()

    csv_path = os.path.join(os.path.dirname(__file__), '../../ml/seasonal_features.csv')
    if not os.path.exists(csv_path):
        print("seasonal_features.csv not found; skipping.")
        return

    with open(csv_path, 'r') as f:
        reader = csv.DictReader(f)
        count = 0
        for row in reader:
            district = row.get('district')
            
            # --- THE FIX IS HERE ---
            # Parse as float first to handle the ".0", then convert to int where necessary
            season_year = int(float(row.get('season', 0)))
            onset_doy = int(float(row.get('onset_doy', 0)))
            max_dry_spell = int(float(row.get('max_dry_spell', 0)))
            rainy_days = int(float(row.get('rainy_days', 0)))
            
            # Rainfall is usually kept as a float since it can have actual decimals
            total_rain = float(row.get('total_rainfall', 0))
            
            # Get location_id (using strip() for spaces and ILIKE for case-insensitivity)
            cur.execute("SELECT id FROM locations WHERE district ILIKE %s", (district.strip(),))
            loc = cur.fetchone()
            if not loc:
                continue
                
            cur.execute("""
                INSERT INTO district_climate_details (location_id, season_year, onset_doy, max_dry_spell_days, rainy_days, total_rainfall_mm)
                VALUES (%s, %s, %s, %s, %s, %s)
                ON CONFLICT (location_id, season_year) DO UPDATE SET
                    onset_doy = EXCLUDED.onset_doy,
                    max_dry_spell_days = EXCLUDED.max_dry_spell_days,
                    rainy_days = EXCLUDED.rainy_days,
                    total_rainfall_mm = EXCLUDED.total_rainfall_mm
            """, (loc[0], season_year, onset_doy, max_dry_spell, rainy_days, total_rain))
            count += 1
            
        conn.commit()
        print(f"Seeded {count} seasonal feature rows.")

    cur.close()
    conn.close()

if __name__ == '__main__':
    main()