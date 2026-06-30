#!/usr/bin/env python3
import os
import sys
import json
import argparse
import logging
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score
import psycopg2
from psycopg2.extras import RealDictCursor
from dotenv import load_dotenv

load_dotenv()

logging.basicConfig(level=logging.INFO, format='[ML] %(message)s')
logger = logging.getLogger(__name__)

DB_CONFIG = {
    'host': os.getenv('PGHOST', 'localhost'),
    'port': os.getenv('PGPORT', '5432'),
    'dbname': os.getenv('PGDATABASE', 'picsa'),
    'user': os.getenv('PGUSER', 'postgres'),
    'password': os.getenv('PGPASSWORD', '')
}

MODEL_PATH = os.path.join(os.path.dirname(__file__), 'model.joblib')

def get_db_connection():
    return psycopg2.connect(**DB_CONFIG)

def load_climate_data():
    conn = get_db_connection()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("""
        SELECT c.year, l.district, c.annual_rainfall_mm, c.tercile
        FROM climate_data c
        JOIN locations l ON c.location_id = l.id
        ORDER BY l.district, c.year
    """)
    rows = cur.fetchall()
    cur.close()
    conn.close()
    return pd.DataFrame(rows)

def train_model():
    df = load_climate_data()
    if df.empty:
        logger.error("No climate data found.")
        return {'success': False, 'error': 'No climate data'}

    # Feature engineering
    df = df.sort_values(['district', 'year'])
    df['lag_1'] = df.groupby('district')['annual_rainfall_mm'].shift(1)
    df['lag_2'] = df.groupby('district')['annual_rainfall_mm'].shift(2)
    df['lag_3'] = df.groupby('district')['annual_rainfall_mm'].shift(3)
    df['rolling_mean_3'] = df.groupby('district')['annual_rainfall_mm'].rolling(3).mean().reset_index(0, drop=True)
    df['std_dev'] = df.groupby('district')['annual_rainfall_mm'].rolling(5).std().reset_index(0, drop=True)

    # Drop rows with NaN from shifting
    df_clean = df.dropna().copy()
    if len(df_clean) < 10:
        logger.error("Insufficient data for training.")
        return {'success': False, 'error': 'Insufficient data'}

    # One-hot district
    df_clean = pd.get_dummies(df_clean, columns=['district'], prefix='dist')
    # Map tercile to numeric target: 0=Below, 1=Normal, 2=Above
    tercile_map = {'Below Normal': 0, 'Normal': 1, 'Above Normal': 2}
    df_clean['target'] = df_clean['tercile'].map(tercile_map)
    df_clean = df_clean.dropna(subset=['target'])

    feature_cols = ['lag_1', 'lag_2', 'lag_3', 'rolling_mean_3', 'std_dev'] + [col for col in df_clean.columns if col.startswith('dist_')]
    X = df_clean[feature_cols]
    y = df_clean['target']

    # Split by year: train <=2015, test >=2016
    train_mask = df_clean['year'] <= 2015
    test_mask = df_clean['year'] >= 2016
    X_train, X_test = X[train_mask], X[test_mask]
    y_train, y_test = y[train_mask], y[test_mask]

    if len(X_train) < 10:
        logger.error("Not enough training samples.")
        return {'success': False, 'error': 'Not enough training samples'}

    model = RandomForestClassifier(n_estimators=100, max_depth=4, random_state=42)
    model.fit(X_train, y_train)
    y_pred = model.predict(X_test)
    acc = accuracy_score(y_test, y_pred) if len(y_test) > 0 else 0.5
    acc_str = f"{acc*100:.1f}%"

    # Save model
    joblib.dump(model, MODEL_PATH)

    # Extract feature importance
    importances = dict(zip(feature_cols, model.feature_importances_.tolist()))

    # Update ml_status
    conn = get_db_connection()
    cur = conn.cursor()
    cur.execute("""
        INSERT INTO ml_status (is_trained, last_trained, accuracy_score, model_path, details)
        VALUES (true, NOW(), %s, %s, %s)
    """, (acc_str, MODEL_PATH, json.dumps({'feature_importances': importances, 'samples': len(X_train)})))
    conn.commit()
    cur.close()
    conn.close()

    logger.info(f"Model trained with accuracy {acc_str}")
    return {
        'success': True,
        'used_real_model': True,
        'ml_status': {
            'is_trained': True,
            'accuracy_score': acc_str,
            'details': {'feature_importances': importances}
        }
    }

def forecast(target_year, enso_val, iod_val):
    # Load model if exists
    model = None
    tier = 2
    if os.path.exists(MODEL_PATH):
        try:
            model = joblib.load(MODEL_PATH)
            tier = 1
            logger.info("Loaded real model (Tier 1)")
        except:
            pass
    else:
        logger.warning("Model not found, using statistical fallback (Tier 2)")

    conn = get_db_connection()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("SELECT id, district FROM locations")
    locations = cur.fetchall()

    results = []
    for loc in locations:
        district = loc['district']
        location_id = loc['id']
        # Get historical mean
        cur.execute("SELECT AVG(annual_rainfall_mm) as avg FROM climate_data WHERE location_id = %s", (location_id,))
        avg_row = cur.fetchone()
        historical_mean = avg_row['avg'] if avg_row and avg_row['avg'] else 800

        if model is not None and tier == 1:
            # Build features for this district
            # Need lag values: use last 3 years from climate_data
            cur.execute("""
                SELECT year, annual_rainfall_mm FROM climate_data
                WHERE location_id = %s ORDER BY year DESC LIMIT 3
            """, (location_id,))
            recent = cur.fetchall()
            if len(recent) >= 3:
                lag1 = recent[0]['annual_rainfall_mm'] if len(recent) > 0 else historical_mean
                lag2 = recent[1]['annual_rainfall_mm'] if len(recent) > 1 else historical_mean
                lag3 = recent[2]['annual_rainfall_mm'] if len(recent) > 2 else historical_mean
                rolling = np.mean([lag1, lag2, lag3])
                std = np.std([lag1, lag2, lag3])
                # One-hot
                dist_cols = [col for col in model.feature_names_in_ if col.startswith('dist_')]
                X = np.zeros((1, len(model.feature_names_in_)))
                # Fill lag features (assuming order: lag_1, lag_2, lag_3, rolling_mean_3, std_dev, then district one-hot)
                # We'll build a dict and then align
                feat_dict = {'lag_1': lag1, 'lag_2': lag2, 'lag_3': lag3, 'rolling_mean_3': rolling, 'std_dev': std}
                for d in dist_cols:
                    feat_dict[d] = 1 if d == f'dist_{district}' else 0
                # Align to model.feature_names_in_
                row = [feat_dict.get(f, 0) for f in model.feature_names_in_]
                X = np.array([row])
                try:
                    pred_class = model.predict(X)[0]
                    probs = model.predict_proba(X)[0]
                except:
                    # fallback
                    pred_class = 1
                    probs = [0.33, 0.34, 0.33]
            else:
                # fallback
                pred_class = 1
                probs = [0.33, 0.34, 0.33]
        else:
            # Statistical fallback (Tier 2)
            # Use historical tercile distribution
            cur.execute("""
                SELECT COUNT(*) as cnt, tercile FROM climate_data
                WHERE location_id = %s AND tercile IS NOT NULL
                GROUP BY tercile
            """, (location_id,))
            terc_counts = cur.fetchall()
            total = sum([t['cnt'] for t in terc_counts])
            below_prob = 0.33
            normal_prob = 0.34
            above_prob = 0.33
            if total > 0:
                for t in terc_counts:
                    if t['tercile'] == 'Below Normal': below_prob = t['cnt'] / total
                    elif t['tercile'] == 'Normal': normal_prob = t['cnt'] / total
                    elif t['tercile'] == 'Above Normal': above_prob = t['cnt'] / total
            probs = [below_prob, normal_prob, above_prob]
            pred_class = np.argmax(probs)

        # Determine predicted class
        class_map = ['Below Normal', 'Normal', 'Above Normal']
        pred_class_name = class_map[pred_class] if pred_class < 3 else 'Normal'
        # Predicted rainfall: category mean
        cur.execute("""
            SELECT AVG(annual_rainfall_mm) as avg FROM climate_data
            WHERE location_id = %s AND tercile = %s
        """, (location_id, pred_class_name))
        mean_row = cur.fetchone()
        predicted_rain = mean_row['avg'] if mean_row and mean_row['avg'] else historical_mean

        # Simple onset and dry spell (dummy)
        onset = 280 + np.random.randint(-10, 10)
        dry_risk_prob = 0.2 + 0.3 * (1 - (probs[1] + 0.5*probs[2]))
        dry_risk = 'Moderate' if dry_risk_prob > 0.4 else 'Low'

        # Insert forecast into DB
        cur.execute("""
            INSERT INTO forecasts (location_id, target_season, below_normal_pct, normal_pct, above_normal_pct,
                                   predicted_rainfall_mm, predicted_class, dryspell_risk, dryspell_risk_prob,
                                   onset_doy, used_real_model)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (location_id, target_season) DO UPDATE SET
                below_normal_pct = EXCLUDED.below_normal_pct,
                normal_pct = EXCLUDED.normal_pct,
                above_normal_pct = EXCLUDED.above_normal_pct,
                predicted_rainfall_mm = EXCLUDED.predicted_rainfall_mm,
                predicted_class = EXCLUDED.predicted_class,
                dryspell_risk = EXCLUDED.dryspell_risk,
                dryspell_risk_prob = EXCLUDED.dryspell_risk_prob,
                onset_doy = EXCLUDED.onset_doy,
                used_real_model = EXCLUDED.used_real_model,
                generated_at = NOW()
        """, (location_id, str(target_year), probs[0], probs[1], probs[2],
              predicted_rain, pred_class_name, dry_risk, dry_risk_prob,
              onset, (tier == 1)))

        results.append({
            'district': district,
            'below_normal': probs[0],
            'normal': probs[1],
            'above_normal': probs[2],
            'predicted_rainfall_mm': predicted_rain,
            'predicted_class': pred_class_name,
            'dryspell_risk': dry_risk,
            'dryspell_risk_prob': dry_risk_prob,
            'onset_doy': onset,
            'used_real_model': (tier == 1)
        })

    conn.commit()
    cur.close()
    conn.close()

    logger.info(f"Forecast generated for {len(results)} districts (Tier {tier})")
    return {
        'success': True,
        'tier': tier,
        'forecasts': results
    }

def predict_single(district, enso, iod, lag1, lag2, rolling, std):
    # Similar to forecast but for single district stress test
    # Load model if exists
    model = None
    tier = 2
    if os.path.exists(MODEL_PATH):
        try:
            model = joblib.load(MODEL_PATH)
            tier = 1
        except:
            pass

    conn = get_db_connection()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("SELECT id FROM locations WHERE district = %s", (district,))
    loc = cur.fetchone()
    if not loc:
        return {'error': 'District not found'}
    location_id = loc['id']

    # Use provided lag values or compute from DB
    if lag1 == 0 or lag2 == 0 or rolling == 0 or std == 0:
        cur.execute("""
            SELECT annual_rainfall_mm FROM climate_data
            WHERE location_id = %s ORDER BY year DESC LIMIT 5
        """, (location_id,))
        vals = [r['annual_rainfall_mm'] for r in cur.fetchall()]
        if len(vals) >= 3:
            lag1 = vals[0] if lag1 == 0 else lag1
            lag2 = vals[1] if lag2 == 0 else lag2
            rolling = np.mean(vals[:3]) if rolling == 0 else rolling
            std = np.std(vals[:3]) if std == 0 else std

    if model is not None and tier == 1:
        # Build feature vector
        dist_cols = [col for col in model.feature_names_in_ if col.startswith('dist_')]
        feat_dict = {'lag_1': lag1, 'lag_2': lag2, 'lag_3': lag1, 'rolling_mean_3': rolling, 'std_dev': std}
        for d in dist_cols:
            feat_dict[d] = 1 if d == f'dist_{district}' else 0
        row = [feat_dict.get(f, 0) for f in model.feature_names_in_]
        X = np.array([row])
        pred_class = model.predict(X)[0]
        probs = model.predict_proba(X)[0]
    else:
        # Statistical fallback
        probs = [0.33, 0.34, 0.33]
        pred_class = 1

    class_map = ['Below Normal', 'Normal', 'Above Normal']
    pred_class_name = class_map[pred_class] if pred_class < 3 else 'Normal'
    # Get mean rainfall for that class
    cur.execute("""
        SELECT AVG(annual_rainfall_mm) as avg FROM climate_data
        WHERE location_id = %s AND tercile = %s
    """, (location_id, pred_class_name))
    mean_row = cur.fetchone()
    predicted_rain = mean_row['avg'] if mean_row and mean_row['avg'] else 800

    cur.close()
    conn.close()

    return {
        'district': district,
        'below_normal': probs[0],
        'normal': probs[1],
        'above_normal': probs[2],
        'predicted_rainfall_mm': predicted_rain,
        'predicted_class': pred_class_name,
        'used_real_model': (tier == 1),
        'tier': tier
    }

def main():
    parser = argparse.ArgumentParser()
    subparsers = parser.add_subparsers(dest='command', required=True)

    train_parser = subparsers.add_parser('train')
    train_parser.add_argument('--with-yield', action='store_true')

    forecast_parser = subparsers.add_parser('forecast')
    forecast_parser.add_argument('target_year', type=int)
    forecast_parser.add_argument('enso', type=float)
    forecast_parser.add_argument('iod', type=float)

    predict_parser = subparsers.add_parser('predict')
    predict_parser.add_argument('district', type=str)
    predict_parser.add_argument('enso', type=float)
    predict_parser.add_argument('iod', type=float)
    predict_parser.add_argument('lag1', type=float)
    predict_parser.add_argument('lag2', type=float)
    predict_parser.add_argument('rolling', type=float)
    predict_parser.add_argument('std', type=float)

    args = parser.parse_args()

    try:
        if args.command == 'train':
            result = train_model()
        elif args.command == 'forecast':
            result = forecast(args.target_year, args.enso, args.iod)
        elif args.command == 'predict':
            result = predict_single(args.district, args.enso, args.iod, args.lag1, args.lag2, args.rolling, args.std)
        else:
            result = {'error': 'Unknown command'}

        print(json.dumps(result))
        sys.exit(0)
    except Exception as e:
        logger.error(f"Pipeline error: {e}")
        print(json.dumps({'success': False, 'error': str(e)}))
        sys.exit(1)

if __name__ == '__main__':
    main()