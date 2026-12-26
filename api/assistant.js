import { runNoraAssistant } from '../lib/noraEngine.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { message, snapshot } = body;
    if (typeof message !== 'string' || !message.trim() || message.length > 1000) {
      return res.status(400).json({ error: 'Please provide a valid message.' });
    }
    if (!snapshot || typeof snapshot !== 'object') {
      return res.status(400).json({ error: 'Missing ledger snapshot.' });
    }
    const result = await runNoraAssistant(message.trim(), snapshot);
    return res.status(200).json(result);
  } catch (err) {
    console.error('Vercel assistant error:', err);
    return res.status(500).json({ error: 'Nora could not process that request right now.' });
  }
}
