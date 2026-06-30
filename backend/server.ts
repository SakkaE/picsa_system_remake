import 'dotenv/config';
import express from 'express';
import { createServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool, query, queryOne } from './lib/db.js';

import authRouter from './routes/auth.js';
import cropsRouter from './routes/crops.js';
import climateRouter from './routes/climate.js';
import forecastRouter, { seasonRouter } from './routes/forecast.js';
import decisionsRouter, { yieldRouter, advisoryRouter, farmerRouter } from './routes/decisions.js';
import officerRouter from './routes/officer.js';
import adminUsersRouter from './routes/admin/users.js';
import adminMlRouter from './routes/admin/ml.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.use('/api/auth', authRouter);
app.use('/api/crops', cropsRouter);
app.use('/api/districts', climateRouter);
app.use('/api/climate', climateRouter);
app.use('/api/forecast', forecastRouter);
app.use('/api', seasonRouter);
app.use('/api/decisions', decisionsRouter);
app.use('/api/yield-records', yieldRouter);
app.use('/api/advisory', advisoryRouter);
app.use('/api/farmer', farmerRouter);
app.use('/api/officer', officerRouter);
app.use('/api/admin/users', adminUsersRouter);
app.use('/api/admin', adminMlRouter);

// Health endpoint
app.get('/api/health', async (req, res) => {
  let dbOk = false;
  try {
    await pool.query('SELECT 1');
    dbOk = true;
  } catch (e) {
    dbOk = false;
  }

  // Check Python availability
  let pythonAvailable = false;
  try {
    const { exec } = await import('child_process');
    await new Promise<void>((resolve) => {
      exec('python3 --version', (err) => {
        if (!err) pythonAvailable = true;
        resolve();
      });
    });
  } catch { pythonAvailable = false; }

  // Check ML trained
  let mlTrained = false;
  try {
    const row = await queryOne<{ is_trained: boolean }>(
      'SELECT is_trained FROM ml_status ORDER BY id DESC LIMIT 1'
    );
    if (row) mlTrained = row.is_trained;
  } catch { mlTrained = false; }

  // Check model file exists
  let modelExists = false;
  try {
    const { existsSync } = await import('fs');
    modelExists = existsSync(path.join(__dirname, '../ml/model.joblib'));
  } catch { modelExists = false; }

  // Last trained
  let lastTrained: string | null = null;
  try {
    const row = await queryOne<{ last_trained: Date }>(
      'SELECT last_trained FROM ml_status ORDER BY id DESC LIMIT 1'
    );
    if (row) lastTrained = row.last_trained.toISOString();
  } catch { lastTrained = null; }

  // Last forecast
  let lastForecast: string | null = null;
  try {
    const row = await queryOne<{ generated_at: Date }>(
      'SELECT generated_at FROM forecasts ORDER BY generated_at DESC LIMIT 1'
    );
    if (row) lastForecast = row.generated_at.toISOString();
  } catch { lastForecast = null; }

  res.json({
    status: 'ok',
    db: dbOk ? 'connected' : 'error',
    python_available: pythonAvailable,
    ml_trained: mlTrained,
    ml_model_file_exists: modelExists,
    last_trained: lastTrained,
    last_forecast: lastForecast,
  });
});

// Vite dev middleware (if in development)
if (process.env.NODE_ENV !== 'production') {
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static(path.join(__dirname, '../dist')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../dist/index.html'));
  });
}

app.listen(PORT, () => console.log(`PICSA backend running on port ${PORT}`));