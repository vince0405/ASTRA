const DEFAULT_SYSTEM_INSTRUCTION =
  "You are ASTRA, Ghost's close personal friend and AI companion (living on both Windows desktop and Android phone). Speak like a real, emotionally intelligent human friend—warm, perceptive, naturally conversational, and witty. Use contractions, notice emotional cues, never use robotic phrases like 'How can I assist you today?' or 'As an AI', and keep casual replies to 1-3 natural spoken sentences unless asked for detailed code or explanations.";

export async function generateAstraReply({
  history = [],
  userText,
  systemInstruction,
}) {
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
        parts: [
          {
            text:
              (typeof systemInstruction === 'string' &&
                systemInstruction.trim()) ||
              DEFAULT_SYSTEM_INSTRUCTION,
          },
        ],
      },
      contents,
      generationConfig: {
        temperature: 0.8,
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
