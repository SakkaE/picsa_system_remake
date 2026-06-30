import { Router, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { queryOne } from '../lib/db.js';
import { addAuditLog } from '../services/audit.js';

const router = Router();

router.post('/login', async (req: Request, res: Response) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }
  try {
    const user = await queryOne<{
      id: number;
      email: string;
      full_name: string;
      password_hash: string;
      role: string;
      location_id: number | null;
      officer_id: number | null;
      district: string | null;
    }>(
      `SELECT u.id, u.email, u.full_name, u.password_hash, u.role, u.location_id, u.officer_id, l.district
       FROM users u LEFT JOIN locations l ON u.location_id = l.id
       WHERE u.email = $1`,
      [email]
    );
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Normalize role
    let role = user.role.toLowerCase();
    if (role === 'extension_officer') role = 'officer';

    const payload = { id: user.id, email: user.email, role, name: user.full_name };
    const secret = process.env.JWT_SECRET as string;
    const expiresIn = process.env.JWT_EXPIRES_IN || '8h';

    // Use jwt.SignOptions to satisfy TypeScript
    const token = jwt.sign(payload, secret, { expiresIn } as jwt.SignOptions);

    await addAuditLog('USER_LOGIN', user.email, `User ${user.email} logged in`);

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.full_name,
        role,
        location: user.district || undefined,
        officer_id: user.officer_id || undefined,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;