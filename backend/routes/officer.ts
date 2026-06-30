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

// Helper to ensure user exists
const getUser = (req: AuthRequest) => {
  if (!req.user) throw new Error('Unauthenticated');
  return req.user;
};

router.get(
  '/assigned-farmers/:officer_id',
  authenticate,
  requireRole('officer', 'admin'),
  async (req: AuthRequest, res: Response) => {
    const officerId = parseInt(req.params.officer_id);
    const user = getUser(req);
    if (user.role === 'officer' && user.id !== officerId) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    try {
      const farmers = await query(
        `SELECT id, full_name, email, location_id FROM users WHERE officer_id = $1 AND role = 'FARMER'`,
        [officerId]
      );
      res.json(farmers);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Database error' });
    }
  }
);

router.get(
  '/farmer-choices-aggregated/:officer_id',
  authenticate,
  requireRole('officer', 'admin'),
  async (req: AuthRequest, res: Response) => {
    const officerId = parseInt(req.params.officer_id);
    const user = getUser(req);
    if (user.role === 'officer' && user.id !== officerId) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    try {
      const farmers = await query<{ id: number }>(
        'SELECT id FROM users WHERE officer_id = $1 AND role = $2',
        [officerId, 'FARMER']
      );
      const farmerIds = farmers.map((f) => f.id);
      if (farmerIds.length === 0) {
        return res.json({
          total_farmers: 0,
          decisions_count: 0,
          crop_breakdown: {},
          raw_decisions: [],
        });
      }
      const decisions = await query<{
        id: number;
        farmer_id: number;
        season: string;
        crop_id: number | null;
        crop_name: string | null;
        farmer_name: string;
      }>(
        `SELECT d.id, d.farmer_id, d.season, dc.crop_id, c.name as crop_name, u.full_name as farmer_name
         FROM decisions d
         LEFT JOIN decision_crops dc ON d.id = dc.decision_id
         LEFT JOIN crops c ON dc.crop_id = c.id
         JOIN users u ON d.farmer_id = u.id
         WHERE d.farmer_id = ANY($1)
         ORDER BY d.created_at`,
        [farmerIds]
      );
      const breakdown: Record<string, number> = {};
      decisions.forEach((d) => {
        if (d.crop_name) {
          breakdown[d.crop_name] = (breakdown[d.crop_name] || 0) + 1;
        }
      });
      const raw = decisions.map((d) => ({
        farmer: d.farmer_name,
        crop: d.crop_name,
        season: d.season,
      }));
      res.json({
        total_farmers: farmerIds.length,
        decisions_count: decisions.length,
        crop_breakdown: breakdown,
        raw_decisions: raw,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Database error' });
    }
  }
);

router.post(
  '/advisories',
  authenticate,
  requireRole('officer', 'admin'),
  async (req: AuthRequest, res: Response) => {
    const { group_id, title, body } = req.body;
    if (!body) return res.status(400).json({ error: 'Body required' });
    try {
      const user = getUser(req);
      await query(
        `INSERT INTO advisories (group_id, officer_id, title, body) VALUES ($1, $2, $3, $4)`,
        [group_id || null, user.id, title || null, body]
      );
      await addAuditLog('ADVISORY_BROADCAST', user.email, `Advisory posted by officer ${user.id}`);
      res.status(201).json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Database error' });
    }
  }
);

router.get('/advisories', async (req: Request, res: Response) => {
  const district = req.query.district as string;
  let sql = `SELECT a.*, u.full_name as officer_name FROM advisories a JOIN users u ON a.officer_id = u.id`;
  const params: any[] = [];
  if (district) {
    sql += ` WHERE u.location_id IN (SELECT id FROM locations WHERE district = $1)`;
    params.push(district);
  }
  sql += ` ORDER BY a.created_at DESC`;
  try {
    const rows = await query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

export default router;