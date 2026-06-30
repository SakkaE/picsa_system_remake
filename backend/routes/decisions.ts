import { Router, Request, Response } from 'express';
import { query, queryOne } from '../lib/db.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/requireRole.js';
import { addAuditLog } from '../services/audit.js';
import { getAdvisoryForCrop } from '../services/advisory.js';
import { scoreCrops } from '../services/scoring.js';   // ← ADDED

// Extend Express Request to include our user
interface AuthRequest extends Request {
  user?: {
    id: number;
    email: string;
    role: string;
    name: string;
  };
}

const decisionsRouter = Router();
const yieldRouter = Router();
const advisoryRouter = Router();
const farmerRouter = Router();

// Helper: get forecast for district (used in crop comparison)
async function getForecastForDistrict(district: string) {
  const row = await queryOne<any>(
    `SELECT f.* FROM forecasts f JOIN locations l ON f.location_id = l.id 
     WHERE l.district = $1 ORDER BY f.generated_at DESC LIMIT 1`,
    [district]
  );
  if (!row) return null;
  return {
    below_normal: row.below_normal_pct,
    normal: row.normal_pct,
    above_normal: row.above_normal_pct,
    predicted_rainfall_mm: row.predicted_rainfall_mm,
    predicted_class: row.predicted_class,
  };
}

async function getMeans(district: string) {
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
  const map = { below: 0, normal: 0, above: 0 };
  means.forEach(m => {
    if (m.category === 'below') map.below = m.avg;
    else if (m.category === 'normal') map.normal = m.avg;
    else if (m.category === 'above') map.above = m.avg;
  });
  return map;
}

// Helper to assert user exists
const getUser = (req: AuthRequest) => {
  if (!req.user) throw new Error('Unauthenticated');
  return req.user;
};

// Decisions routes
decisionsRouter.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    let rows;
    if (req.user?.role === 'admin') {
      rows = await query(
        `SELECT d.*, u.full_name as farmer_name FROM decisions d JOIN users u ON d.farmer_id = u.id ORDER BY created_at DESC`
      );
    } else if (req.user?.role === 'farmer') {
      const user = getUser(req);
      rows = await query(
        `SELECT d.*, u.full_name as farmer_name FROM decisions d JOIN users u ON d.farmer_id = u.id WHERE d.farmer_id = $1 ORDER BY created_at DESC`,
        [user.id]
      );
    } else {
      // officer
      const user = getUser(req);
      rows = await query(
        `SELECT d.*, u.full_name as farmer_name FROM decisions d JOIN users u ON d.farmer_id = u.id WHERE d.farmer_id IN (SELECT id FROM users WHERE officer_id = $1) ORDER BY created_at DESC`,
        [user.id]
      );
    }
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

decisionsRouter.get('/farmer/:id', authenticate, async (req: AuthRequest, res: Response) => {
  const farmerId = parseInt(req.params.id);
  const user = getUser(req);
  if (user.role === 'farmer' && user.id !== farmerId) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  try {
    const rows = await query(
      `SELECT d.*, u.full_name as farmer_name FROM decisions d JOIN users u ON d.farmer_id = u.id WHERE d.farmer_id = $1 ORDER BY created_at DESC`,
      [farmerId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

decisionsRouter.post('/', authenticate, requireRole('farmer'), async (req: AuthRequest, res: Response) => {
  const { season, reasoning, crops } = req.body;
  if (!season || !crops || !Array.isArray(crops) || crops.length === 0) {
    return res.status(400).json({ error: 'season and crops array required' });
  }
  try {
    const user = getUser(req);
    const result = await queryOne<{ id: number }>(
      `INSERT INTO decisions (farmer_id, season, reasoning) VALUES ($1, $2, $3) 
       ON CONFLICT (farmer_id, season) DO UPDATE SET reasoning = EXCLUDED.reasoning RETURNING id`,
      [user.id, season, reasoning]
    );
    if (!result) {
      return res.status(500).json({ error: 'Failed to create decision' });
    }
    const decisionId = result.id;
    // Insert crop associations
    await query('DELETE FROM decision_crops WHERE decision_id=$1', [decisionId]);
    for (const cropName of crops) {
      const crop = await queryOne<{ id: number }>('SELECT id FROM crops WHERE name=$1', [cropName]);
      if (crop) {
        await query('INSERT INTO decision_crops (decision_id, crop_id) VALUES ($1, $2)', [decisionId, crop.id]);
      }
    }
    await addAuditLog('FARMER_DECISION', user.email, `Decision ${decisionId} for season ${season}`);
    res.status(201).json({ id: decisionId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

decisionsRouter.patch('/:id/outcome', authenticate, async (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id);
  const { season_outcome, yield_estimate_tha, outcome_notes } = req.body;
  if (!season_outcome) return res.status(400).json({ error: 'season_outcome required' });
  try {
    const decision = await queryOne<{ farmer_id: number }>('SELECT farmer_id FROM decisions WHERE id=$1', [id]);
    if (!decision) return res.status(404).json({ error: 'Decision not found' });
    const user = getUser(req);
    if (user.role === 'farmer' && user.id !== decision.farmer_id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await query(
      `UPDATE decisions SET season_outcome=$1, yield_estimate_tha=$2, outcome_notes=$3, outcome_recorded_at=NOW() WHERE id=$4`,
      [season_outcome, yield_estimate_tha, outcome_notes, id]
    );
    await addAuditLog('DECISION_OUTCOME', user.email, `Decision ${id} outcome ${season_outcome}`);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Yield records
yieldRouter.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  const { farmer_id, crop_name, season, actual_yield_kg, yield_category, rainfall_actual_mm, notes } = req.body;
  const user = getUser(req);
  const farmerId = farmer_id || user.id;
  if (user.role === 'farmer' && farmerId !== user.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  if (!crop_name || !season) return res.status(400).json({ error: 'Missing crop_name or season' });
  try {
    await query(
      `INSERT INTO yield_records (farmer_id, crop_name, season, actual_yield_kg, yield_category, rainfall_actual_mm, notes) 
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [farmerId, crop_name, season, actual_yield_kg, yield_category, rainfall_actual_mm, notes]
    );
    await addAuditLog('YIELD_RECORD', user.email, `Yield record for ${crop_name} ${season}`);
    res.status(201).json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

yieldRouter.get('/', authenticate, requireRole('admin', 'officer'), async (req: AuthRequest, res: Response) => {
  try {
    const rows = await query('SELECT * FROM yield_records ORDER BY recorded_at DESC');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

yieldRouter.get('/farmer/:id', authenticate, async (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id);
  const user = getUser(req);
  if (user.role === 'farmer' && user.id !== id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  try {
    const rows = await query('SELECT * FROM yield_records WHERE farmer_id=$1 ORDER BY recorded_at DESC', [id]);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Advisory lookup
advisoryRouter.get('/:crop/:category', async (req: Request, res: Response) => {
  const { crop, category } = req.params;
  try {
    const text = await getAdvisoryForCrop(crop, category);
    res.json({ crop, category, advisory: text });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Farmer crop comparison
farmerRouter.get('/crop-comparison/:farmer_id', authenticate, async (req: AuthRequest, res: Response) => {
  const farmerId = parseInt(req.params.farmer_id);
  const user = getUser(req);
  if (user.role === 'farmer' && user.id !== farmerId) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  try {
    // Get farmer location district
    const u = await queryOne<{ location_id: number }>('SELECT location_id FROM users WHERE id=$1', [farmerId]);
    if (!u) return res.status(404).json({ error: 'Farmer not found' });
    const loc = await queryOne<{ district: string }>('SELECT district FROM locations WHERE id=$1', [u.location_id]);
    if (!loc) return res.status(404).json({ error: 'Location not found' });
    const district = loc.district;

    const forecast = await getForecastForDistrict(district);
    if (!forecast) return res.status(404).json({ error: 'Forecast not found' });

    const crops = await query<any>('SELECT * FROM crops');
    const probs = { below_normal: forecast.below_normal, normal: forecast.normal, above_normal: forecast.above_normal };
    const means = await getMeans(district);
    const scored = scoreCrops(crops, probs, means, forecast.predicted_rainfall_mm);

    res.json({ district, forecast, scored });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

export default decisionsRouter;
export { yieldRouter, advisoryRouter, farmerRouter };