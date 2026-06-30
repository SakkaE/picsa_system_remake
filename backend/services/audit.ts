import { query } from '../lib/db.js';

export async function addAuditLog(action: string, actor: string, details: string): Promise<void> {
  try {
    await query('INSERT INTO audit_logs (action, actor, details) VALUES ($1, $2, $3)', [action, actor, details]);
  } catch (err) {
    console.error('Audit log error:', err);
  }
}