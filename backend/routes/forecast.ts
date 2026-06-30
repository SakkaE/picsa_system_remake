import { Router, Request } from 'express';
import { query, queryOne } from '../lib/db.js';
import { rateLimiter } from '../middleware/rateLimiter.js';
import { scoreCrops } from '../services/scoring.js';
import { generateAIAdvisory } from '../services/advisory.js';

const forecastRouter = Router();
const seasonRouter = Router();

// Helper: get forecast for district
async function getForecastForDistrict(district: string) {
  const row = await queryOne<any>(
    `SELECT f.*, l.district
     FROM forecasts f JOIN locations l ON f.location_id = l.id
     WHERE l.district = $1
     ORDER BY f.generated_at DESC LIMIT 1`,
    [district]
  );
  if (!row) return null;

  // Compute historical normal
  const normal = await queryOne<{ avg: number }>(
    `SELECT AVG(annual_rainfall_mm) as avg 
     FROM climate_data c JOIN locations l ON c.location_id = l.id 
     WHERE l.district = $1`,
    [district]
  );
  const historicalNormal = normal ? normal.avg : 0;
  const vsNormalPct = historicalNormal ? ((row.predicted_rainfall_mm - historicalNormal) / historicalNormal * 100) : 0;

  return {
    below_normal: row.below_normal_pct,
    normal: row.normal_pct,
    above_normal: row.above_normal_pct,
    predicted_rainfall_mm: row.predicted_rainfall_mm,
    predicted_class: row.predicted_class,
    dryspell_risk: row.dryspell_risk,
    dryspell_risk_prob: row.dryspell_risk_prob,
    onset_doy: row.onset_doy,
    used_real_model: row.used_real_model,
    generated_at: row.generated_at.toISOString(),
    historical_normal_mm: historicalNormal,
    vs_normal_pct: vsNormalPct,
  };
}

// Get forecast for a specific district
forecastRouter.get('/:district', async (req: Request, res) => {
  const district = req.params.district;
  try {
    const forecast = await getForecastForDistrict(district);
    if (!forecast) return res.status(404).json({ error: 'No forecast found' });
    res.json(forecast);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Get season prediction (probabilities only)
seasonRouter.get('/predict-season', async (req: Request, res) => {
  const district = req.query.district as string;
  if (!district) return res.status(400).json({ error: 'District required' });
  try {
    const forecast = await getForecastForDistrict(district);
    if (!forecast) return res.status(404).json({ error: 'No forecast' });
    res.json({
      district,
      below_normal: forecast.below_normal,
      normal: forecast.normal,
      above_normal: forecast.above_normal,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Get crop recommendations with advisory (rate limited)
seasonRouter.get('/recommend-crops', rateLimiter, async (req: Request, res) => {
  const district = req.query.district as string;
  if (!district) return res.status(400).json({ error: 'District required' });

  try {
    const forecast = await getForecastForDistrict(district);
    if (!forecast) return res.status(404).json({ error: 'No forecast' });

    const probs = {
      below_normal: forecast.below_normal,
      normal: forecast.normal,
      above_normal: forecast.above_normal,
    };

    // Get all crops
    const crops = await query<any>('SELECT * FROM crops ORDER BY name');

    // Compute category means for this district
    const means = await query<{ category: string; avg: number }>(
      `SELECT 
         CASE 
           WHEN tercile = 'Below Normal' THEN 'below'
           WHEN tercile = 'Normal' THEN 'normal'
           WHEN tercile = 'Above Normal' THEN 'above'
         END as category,
         AVG(annual_rainfall_mm) as avg
       FROM climate_data c JOIN locations l ON c.location_id = l.id
       WHERE l.district = $1 AND tercile IS NOT NULL
       GROUP BY category`,
      [district]
    );

    const meanMap = { below: 0, normal: 0, above: 0 };
    means.forEach(m => {
      if (m.category === 'below') meanMap.below = m.avg;
      else if (m.category === 'normal') meanMap.normal = m.avg;
      else if (m.category === 'above') meanMap.above = m.avg;
    });

    // Fallback if no means: use overall average
    if (!meanMap.below && !meanMap.normal && !meanMap.above) {
      const overall = await queryOne<{ avg: number }>(
        'SELECT AVG(annual_rainfall_mm) as avg FROM climate_data c JOIN locations l ON c.location_id = l.id WHERE l.district=$1',
        [district]
      );
      const avg = overall ? overall.avg : 800;
      meanMap.below = avg * 0.8;
      meanMap.normal = avg;
      meanMap.above = avg * 1.2;
    }

    // Score crops
    const scored = scoreCrops(crops, probs, meanMap, forecast.predicted_rainfall_mm);
    const top4 = scored.slice(0, 4);

    // Generate advisory
    const advisory = await generateAIAdvisory(
      district,
      forecast.predicted_class,
      probs,
      top4.map(c => c.name)
    );

    res.json({
      district,
      forecast: forecast,
      recommendations: top4,
      advisory,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

export default forecastRouter;
export { seasonRouter };