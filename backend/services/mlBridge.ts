import { spawn, execFile } from 'child_process';
import { query, queryOne } from '../lib/db.js';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(__dirname, '../..');

const PYTHON_CMD = process.platform === 'win32' ? 'python' : 'python3';
const PIPELINE_PATH = path.join(projectRoot, 'ml', 'pipeline.py');

export function runPythonStreaming(args: string[]): Promise<any> {
  return new Promise((resolve, reject) => {
    const proc = spawn(PYTHON_CMD, [PIPELINE_PATH, ...args], { env: { ...process.env } });
    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', (data) => {
      const str = data.toString();
      stdout += str;
      console.log(`[Python] ${str}`);
    });
    proc.stderr.on('data', (data) => {
      const str = data.toString();
      stderr += str;
      console.error(`[Python stderr] ${str}`);
    });
    proc.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`Python process exited with code ${code}: ${stderr}`));
      } else {
        try {
          const json = JSON.parse(stdout);
          resolve(json);
        } catch (e) {
          reject(new Error(`Failed to parse JSON from Python: ${stdout}`));
        }
      }
    });
  });
}

export function runPythonPipeline(args: string[]): Promise<any | null> {
  return new Promise((resolve, reject) => {
    execFile(PYTHON_CMD, [PIPELINE_PATH, ...args], { env: { ...process.env } }, (error, stdout, stderr) => {
      if (error) {
        reject(error);
        return;
      }
      try {
        const json = JSON.parse(stdout);
        resolve(json);
      } catch (e) {
        reject(new Error(`Failed to parse JSON: ${stdout}`));
      }
    });
  });
}

export async function acquireMLLock(taskType: string): Promise<number | null> {
  // Insert a row with status 'running' if no other running task of same type
  const existing = await queryOne<{ id: number }>(
    `SELECT id FROM ml_tasks WHERE task_type = $1 AND status = 'running'`,
    [taskType]
  );
  if (existing) return null;
  const result = await queryOne<{ id: number }>(
    `INSERT INTO ml_tasks (task_type, status, started_at) VALUES ($1, 'running', NOW()) RETURNING id`,
    [taskType]
  );
  return result ? result.id : null;
}

export async function releaseMLLock(taskId: number, status: 'done' | 'failed'): Promise<void> {
  await query(
    `UPDATE ml_tasks SET status = $1, finished_at = NOW() WHERE id = $2`,
    [status, taskId]
  );
}

export async function getMLTaskStatus(taskType: string): Promise<any> {
  return queryOne(
    `SELECT * FROM ml_tasks WHERE task_type = $1 AND status = 'running' ORDER BY started_at DESC LIMIT 1`,
    [taskType]
  );
}