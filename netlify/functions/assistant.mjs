import { runNoraAssistant } from '../../lib/noraEngine.js';

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }
  try {
    const body = event.body ? JSON.parse(event.body) : {};
    const { message, snapshot } = body;
    if (typeof message !== 'string' || !message.trim() || message.length > 1000) {
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Please provide a valid message.' }),
      };
    }
    if (!snapshot || typeof snapshot !== 'object') {
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Missing ledger snapshot.' }),
      };
    }
    const result = await runNoraAssistant(message.trim(), snapshot);
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result),
    };
  } catch (err) {
    console.error('Netlify assistant error:', err);
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Nora could not process that request right now.' }),
    };
  }
};
