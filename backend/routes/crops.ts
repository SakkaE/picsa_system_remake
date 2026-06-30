import { Router, Request, Response } from 'express';
import { query, queryOne } from '../lib/db.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/requireRole.js';
import { addAuditLog } from '../services/audit.js';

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

// GET /api/crops - public
router.get('/', async (req: Request, res: Response) => {
  try {
    const crops = await query('SELECT * FROM crops ORDER BY name');
    res.json(crops);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// POST /api/crops - admin only
router.post('/', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  const { name, scientific_name, category, min_rain_mm, ideal_rain_mm, max_rain_mm, water_req, maturity_days, drought_tolerance, yield_potential, description } = req.body;
  if (!name || min_rain_mm === undefined || max_rain_mm === undefined || maturity_days === undefined) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  try {
    const result = await queryOne<{ id: number }>(
      `INSERT INTO crops (name, scientific_name, category, min_rain_mm, ideal_rain_mm, max_rain_mm, water_req, maturity_days, drought_tolerance, yield_potential, description)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
      [name, scientific_name, category, min_rain_mm, ideal_rain_mm, max_rain_mm, water_req, maturity_days, drought_tolerance, yield_potential, description]
    );
    if (!result) {
      return res.status(500).json({ error: 'Failed to create crop' });
    }
    const user = getUser(req);
    await addAuditLog('CROP_CREATE', user.email, `Created crop ${name}`);
    res.status(201).json({ id: result.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// PUT /api/crops/:id - admin only
router.put('/:id', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id);
  const updates = req.body;
  const fields = Object.keys(updates).map((k, i) => `${k}=$${i + 2}`).join(', ');
  const values = Object.values(updates);
  if (!fields) {
    return res.status(400).json({ error: 'No fields to update' });
  }
  try {
    await query(`UPDATE crops SET ${fields} WHERE id=$1`, [id, ...values]);
    const user = getUser(req);
    await addAuditLog('CROP_UPDATE', user.email, `Updated crop id ${id}`);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// DELETE /api/crops/:id - admin only
router.delete('/:id', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id);
  try {
    await query('DELETE FROM crops WHERE id=$1', [id]);
    const user = getUser(req);
    await addAuditLog('CROP_DELETE', user.email, `Deleted crop id ${id}`);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

export default router;