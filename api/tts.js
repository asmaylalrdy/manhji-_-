export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'GEMINI_API_KEY غير مضبوط' });

  const { text, gender } = req.body || {};
  if (!text || text.length > 1500) return res.status(400).json({ error: 'نص غير صالح' });

  try {
    const r = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { voice: gender === 'male' ? 'Charon' : 'Kore' } }
          }
        })
      }
    );
    const data = await r.json();
    const audio = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!r.ok || !audio) {
      console.error('TTS:', JSON.stringify(data));
      return res.status(r.ok ? 502 : r.status).json({ error: data?.error?.message || 'تعذر توليد الصوت' });
    }
    return res.status(200).json({ audio: audio.data, mimeType: audio.mimeType || 'audio/wav' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'تعذر توليد الصوت' });
  }
}
