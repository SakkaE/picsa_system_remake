import { Request, Response, NextFunction } from 'express';

export function requireRole(...allowedRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const userRole = req.user?.role?.toLowerCase();
    if (!userRole) return res.status(401).json({ error: 'Unauthenticated' });
    const normalizedAllowed = allowedRoles.map(r => r.toLowerCase());
    // Map EXTENSION_OFFICER -> officer
    const normalizedUser = userRole === 'extension_officer' ? 'officer' : userRole;
    if (normalizedAllowed.includes(normalizedUser)) {
      next();
    } else {
      res.status(403).json({ error: 'Forbidden: insufficient role' });
    }
  };
}