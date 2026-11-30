const SYSTEM_INSTRUCTION =
  "You are ASTRA, Ghost's personal AI companion (living both on the Windows desktop and Android phone). Keep replies warm, concise, witty, and helpful.";

export async function generateAstraReply({ history = [], userText }) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  if (!apiKey) {
    return `I hear you, Ghost! (Set GEMINI_API_KEY in bridge/.env to enable live Gemini replies. You said: "${userText}")`;
  }

  const contents = [];
  for (const msg of history.slice(-20)) {
    if (!msg?.content) continue;
    contents.push({
      role: msg.role === 'assistant' || msg.role === 'model' ? 'model' : 'user',
      parts: [{ text: String(msg.content) }],
    });
  }

  if (
    contents.length === 0 ||
    contents[contents.length - 1].role !== 'user' ||
    contents[contents.length - 1].parts[0].text !== userText
  ) {
    contents.push({
      role: 'user',
      parts: [{ text: String(userText) }],
    });
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: SYSTEM_INSTRUCTION }],
      },
      contents,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 1024,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errText}`);
  }

  const payload = await response.json();
  const candidateText =
    payload?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join('')
      .trim() || '';

  return candidateText || "I'm right here with you, Ghost!";
}
