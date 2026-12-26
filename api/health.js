export default function handler(_req, res) {
  res.status(200).json({
    ok: true,
    aiMode: process.env.GEMINI_API_KEY ? 'gemini' : 'grounded-local',
  });
}
