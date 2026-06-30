import { Router, Request, Response } from 'express';
import { query, queryOne } from '../lib/db.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/requireRole.js';
import { addAuditLog } from '../services/audit.js';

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

// Helper: get district allowlist
async function getDistricts(): Promise<string[]> {
  const rows = await query<{ district: string }>('SELECT district FROM locations');
  return rows.map(r => r.district);
}

// GET /api/districts - public
router.get('/districts', async (req: Request, res: Response) => {
  try {
    const districts = await getDistricts();
    res.json(districts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// GET /api/climate/history - public
router.get('/history', async (req: Request, res: Response) => {
  try {
    const data = await query<{ year: number; district: string; annual_rainfall_mm: number }>(
      `SELECT c.year, l.district, c.annual_rainfall_mm
       FROM climate_data c JOIN locations l ON c.location_id = l.id
       ORDER BY c.year, l.district`
    );
    // Transform to wide format
    const map = new Map<number, Record<string, number>>();
    data.forEach(row => {
      if (!map.has(row.year)) map.set(row.year, {});
      map.get(row.year)![row.district] = row.annual_rainfall_mm;
    });
    const result = Array.from(map.entries()).map(([year, districts]) => ({ year, ...districts }));
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// POST /api/climate - admin only
router.post('/', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  const { district, year, annual_rainfall_mm } = req.body;
  if (!district || !year || annual_rainfall_mm === undefined) {
    return res.status(400).json({ error: 'Missing fields' });
  }
  const districts = await getDistricts();
  if (!districts.includes(district)) {
    return res.status(400).json({ error: 'Invalid district' });
  }
  try {
    const loc = await queryOne<{ id: number }>('SELECT id FROM locations WHERE district=$1', [district]);
    if (!loc) return res.status(400).json({ error: 'District not found' });
    await query(
      `INSERT INTO climate_data (location_id, year, annual_rainfall_mm) VALUES ($1,$2,$3)
       ON CONFLICT (location_id, year) DO UPDATE SET annual_rainfall_mm = EXCLUDED.annual_rainfall_mm`,
      [loc.id, year, annual_rainfall_mm]
    );
    const user = getUser(req);
    await addAuditLog('CLIMATE_INGESTION', user.email, `Added climate ${district} ${year} ${annual_rainfall_mm}`);
    res.status(201).json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// DELETE /api/climate/:year - admin only
router.delete('/:year', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  const year = parseInt(req.params.year);
  const district = req.query.district as string;
  if (!district) return res.status(400).json({ error: 'District query param required' });
  try {
    const loc = await queryOne<{ id: number }>('SELECT id FROM locations WHERE district=$1', [district]);
    if (!loc) return res.status(400).json({ error: 'District not found' });
    await query('DELETE FROM climate_data WHERE location_id=$1 AND year=$2', [loc.id, year]);
    const user = getUser(req);
    await addAuditLog('CLIMATE_DELETION', user.email, `Deleted climate ${district} ${year}`);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

export default router;