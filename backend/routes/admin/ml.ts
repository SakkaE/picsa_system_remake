import { Router, Request, Response } from 'express';
import { query, queryOne } from '../../lib/db.js';
import { authenticate } from '../../middleware/authenticate.js';
import { requireRole } from '../../middleware/requireRole.js';
import { addAuditLog } from '../../services/audit.js';
import { runPythonStreaming, runPythonPipeline, acquireMLLock, releaseMLLock, getMLTaskStatus } from '../../services/mlBridge.js';

// Extend Express Request to include our user
interface AuthRequest extends Request {
  user?: {
    id: number;
    email: string;
    role: string;
    name: string;
  };
}

const router = Router();

// Helper to assert user exists
const getUser = (req: AuthRequest) => {
  if (!req.user) throw new Error('Unauthenticated');
  return req.user;
};

// Helper to get ML status
async function getMLStatus() {
  const row = await queryOne<any>('SELECT * FROM ml_status ORDER BY id DESC LIMIT 1');
  return row || { is_trained: false, used_fallback: false, accuracy_score: null, details: null, last_trained: null };
}

router.get('/ml/status', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const status = await getMLStatus();
    res.json(status);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

router.post('/ml/train', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  const lockId = await acquireMLLock('train');
  if (!lockId) return res.status(409).json({ error: 'Training already in progress' });
  try {
    const result = await runPythonStreaming(['train']);
    await releaseMLLock(lockId, 'done');
    const user = getUser(req);
    await addAuditLog('ML_TRAINING', user.email, 'Training completed');
    res.json(result);
  } catch (err: any) {
    await releaseMLLock(lockId, 'failed');
    const user = getUser(req);
    await addAuditLog('ML_TRAINING_FAILED', user.email, err.message);
    res.status(500).json({ error: err.message });
  }
});

router.post('/forecast/generate', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  const { target_year, enso, iod } = req.body;
  if (!target_year || enso === undefined || iod === undefined) {
    return res.status(400).json({ error: 'target_year, enso, iod required' });
  }
  const lockId = await acquireMLLock('forecast');
  if (!lockId) return res.status(409).json({ error: 'Forecast generation already in progress' });
  try {
    const result = await runPythonStreaming(['forecast', String(target_year), String(enso), String(iod)]);
    await releaseMLLock(lockId, 'done');
    const user = getUser(req);
    await addAuditLog('FORECAST_GENERATION', user.email, `Forecast for ${target_year} generated`);
    res.json(result);
  } catch (err: any) {
    // Fallback: use statistical method (simplified)
    console.warn('ML forecast failed, using fallback:', err.message);
    const user = getUser(req);
    await addAuditLog('FORECAST_GENERATION_FALLBACK', user.email, err.message);
    // Generate statistical forecast for all districts
    try {
      const districts = await query<{ id: number; district: string }>('SELECT id, district FROM locations');
      const stats = [];
      for (const loc of districts) {
        // Use historical average for each district
        const avg = await queryOne<{ avg: number }>(
          'SELECT AVG(annual_rainfall_mm) as avg FROM climate_data WHERE location_id = $1',
          [loc.id]
        );
        const mean = avg ? avg.avg : 800;
        const below = 0.33;
        const normal = 0.34;
        const above = 0.33;
        const predRain = mean;
        const predClass = 'Normal';
        await query(
          `INSERT INTO forecasts (location_id, target_season, below_normal_pct, normal_pct, above_normal_pct, predicted_rainfall_mm, predicted_class, used_real_model)
           VALUES ($1, $2, $3, $4, $5, $6, $7, false)
           ON CONFLICT (location_id, target_season) DO UPDATE SET
             below_normal_pct = EXCLUDED.below_normal_pct,
             normal_pct = EXCLUDED.normal_pct,
             above_normal_pct = EXCLUDED.above_normal_pct,
             predicted_rainfall_mm = EXCLUDED.predicted_rainfall_mm,
             predicted_class = EXCLUDED.predicted_class,
             used_real_model = false,
             generated_at = NOW()`,
          [loc.id, String(target_year), below, normal, above, predRain, predClass]
        );
        stats.push({ district: loc.district, below, normal, above, predicted_rainfall_mm: predRain, predicted_class: predClass });
      }
      await releaseMLLock(lockId, 'done');
      res.json({ success: true, fallback: true, forecasts: stats });
    } catch (fallbackErr) {
      await releaseMLLock(lockId, 'failed');
      res.status(500).json({ error: 'Fallback also failed' });
    }
  }
});

router.post('/ml/predict-stress-test', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  const { district, enso, iod, lag1, lag2, rolling, std } = req.body;
  if (!district || enso === undefined || iod === undefined) {
    return res.status(400).json({ error: 'district, enso, iod required' });
  }
  try {
    const result = await runPythonPipeline(['predict', district, String(enso), String(iod), String(lag1 || 0), String(lag2 || 0), String(rolling || 0), String(std || 0)]);
    const user = getUser(req);
    await addAuditLog('ML_STRESS_TEST', user.email, `Stress test for ${district}`);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/external/oni', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  const { year, enso, iod, note } = req.body;
  if (!year || enso === undefined || iod === undefined) {
    return res.status(400).json({ error: 'year, enso, iod required' });
  }
  const user = getUser(req);
  await addAuditLog('ONI_MANUAL_OVERRIDE', user.email, `Year ${year} ENSO=${enso} IOD=${iod} note=${note || ''}`);
  res.json({ success: true });
});

router.post('/ml/retrain-with-yield', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  // Check yield record count
  const count = await queryOne<{ count: number }>('SELECT COUNT(*) FROM yield_records');
  if (!count || count.count < 5) {
    return res.status(400).json({ error: 'Need at least 5 yield records to retrain' });
  }
  const lockId = await acquireMLLock('train');
  if (!lockId) return res.status(409).json({ error: 'Training already in progress' });
  try {
    const result = await runPythonStreaming(['train', '--with-yield']);
    await releaseMLLock(lockId, 'done');
    const user = getUser(req);
    await addAuditLog('ML_RETRAIN_WITH_YIELD', user.email, 'Retraining with yield data');
    res.json(result);
  } catch (err: any) {
    await releaseMLLock(lockId, 'failed');
    res.status(500).json({ error: err.message });
  }
});

router.get('/ml/feature-importance', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const status = await getMLStatus();
    const details = status.details || {};
    const importance = details.feature_importances || [];
    res.json({ feature_importances: importance });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

router.get('/logs', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const logs = await query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 500');
    res.json(logs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

export default router;