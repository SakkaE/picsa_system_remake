import { Router, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { query, queryOne } from '../../lib/db.js';
import { authenticate } from '../../middleware/authenticate.js';
import { requireRole } from '../../middleware/requireRole.js';
import { addAuditLog } from '../../services/audit.js';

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

router.get('/', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const users = await query(
      `SELECT u.id, u.full_name, u.email, u.role, u.location_id, l.district, u.officer_id
       FROM users u LEFT JOIN locations l ON u.location_id = l.id
       ORDER BY u.id`
    );
    res.json(users);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

router.post('/', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  const { full_name, email, password, role, location_id, officer_id } = req.body;
  if (!full_name || !email || !password || !role) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  if (!['ADMIN', 'EXTENSION_OFFICER', 'FARMER'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }
  try {
    const hashed = await bcrypt.hash(password, 12);
    const result = await queryOne<{ id: number }>(
      `INSERT INTO users (full_name, email, password_hash, role, location_id, officer_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [full_name, email, hashed, role, location_id || null, officer_id || null]
    );
    
    // Check if insertion succeeded
    if (!result) {
      return res.status(500).json({ error: 'Failed to create user' });
    }
    
    const user = getUser(req);
    await addAuditLog('USER_CREATE', user.email, `Created user ${email} with role ${role}`);
    res.status(201).json({ id: result.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

router.delete('/:id', authenticate, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id);
  try {
    const user = await queryOne<{ email: string }>('SELECT email FROM users WHERE id=$1', [id]);
    if (!user) return res.status(404).json({ error: 'User not found' });
    await query('DELETE FROM users WHERE id=$1', [id]);
    const currentUser = getUser(req);
    await addAuditLog('USER_DELETE', currentUser.email, `Deleted user ${user.email}`);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

export default router;