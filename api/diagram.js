import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey);

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!apiKey) return res.status(500).json({ error: "GEMINI_API_KEY غير مضبوط في Vercel." });

  const { stage, grade, subject, prompt, explanation } = req.body;
  try {
    const r = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-nano-banana-2.1:generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text:
            `Draw a clean, simple educational diagram on a white background for a ${stage} student (${grade}), subject: ${subject}. Lesson: ${prompt}. Summary: ${(explanation || "").slice(0, 600)}. Keep labels few and short.` }] }],
          generationConfig: { responseModalities: ["TEXT", "IMAGE"] }
        })
      }
    );
    const data = await r.json();
    const image = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
    // حد Vercel للرد حوالي 4.5 ميجابايت
    if (image && image.data.length < 4000000) {
      return res.status(200).json({
        imageUrl: `data:${image.mimeType};base64,${image.data}`,
        caption: `رسم توضيحي — ${subject || "الدرس"}`
      });
    }
    if (!r.ok) console.error("Image:", JSON.stringify(data));

    // بديل نصي إذا لم تتوفر الصورة
    const model = genAI.getGenerativeModel({ model: "gemini-3.6-flash" });
    const fallback = await model.generateContent(
      `صمّم مخططاً توضيحياً نصياً مبسطاً بالعربية لدرس (${prompt}) في مادة (${subject}) للصف (${grade}).`
    );
    return res.status(200).json({
      diagramText: fallback.response.text(),
      caption: `مخطط توضيحي — ${subject || "الدرس"}`
    });
  } catch (error) {
    console.error("Diagram API Error:", error);
    return res.status(500).json({ error: "تعذر إنشاء الرسم التوضيحي حالياً." });
  }
}
