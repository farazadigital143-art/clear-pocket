import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import admin from 'firebase-admin';
import { runNoraAssistant } from './lib/noraEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));

if (!admin.apps.length) {
  admin.initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, aiMode: process.env.GEMINI_API_KEY ? 'gemini' : 'grounded-local' });
});

app.post('/api/assistant', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const idToken = authHeader.slice(7).trim();
      try {
        await admin.auth().verifyIdToken(idToken);
      } catch {
        return res.status(401).json({ error: 'Invalid authentication token.' });
      }
    }

    const { message, snapshot } = req.body || {};
    if (typeof message !== 'string' || !message.trim() || message.length > 1000) {
      return res.status(400).json({ error: 'Please provide a valid message.' });
    }
    if (!snapshot || typeof snapshot !== 'object') {
      return res.status(400).json({ error: 'Missing ledger snapshot.' });
    }

    const result = await runNoraAssistant(message.trim(), snapshot);
    return res.json(result);
  } catch (err) {
    console.error('Assistant endpoint error:', err);
    return res.status(500).json({ error: 'Nora could not process that request right now.' });
  }
});

const distDir = path.join(__dirname, 'dist');
app.use(
  express.static(distDir, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
    },
  })
);
app.get('*', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(path.join(distDir, 'index.html'));
});

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
app.listen(PORT, HOST, () => {
  console.log(`Clear Pocket listening at http://localhost:${PORT}`);
});
