import app, { ensureReady } from '../server/app.js';

export default async function handler(req, res) {
  try {
    await ensureReady();
    return app(req, res);
  } catch (err) {
    console.error('Vercel API Error:', err);
    return res.status(500).json({ error: err?.message || 'Server initialization failed' });
  }
}
