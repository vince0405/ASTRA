import * as Speech from 'expo-speech';

export const VOICE_PRESETS = [
  {
    id: 'child_cute',
    label: '👧 Cute Human Child — Sweet & Playful (Default)',
    pitch: 1.34,
    rate: 1.03,
  },
  {
    id: 'child_soft',
    label: '🧒 Soft Little Child — Gentle & Shy',
    pitch: 1.26,
    rate: 0.95,
  },
  {
    id: 'child_energetic',
    label: '🌟 Energetic Kid — Happy & Bouncy',
    pitch: 1.42,
    rate: 1.07,
  },
  {
    id: 'human_warm',
    label: '✨ Natural Human — Warm & Clear',
    pitch: 1.0,
    rate: 0.98,
  },
  {
    id: 'human_soft',
    label: '🌿 Natural Human — Soft & Calm',
    pitch: 0.95,
    rate: 0.93,
  },
];

let cachedBestVoiceIdentifier = null;

// Clean markdown and emoji symbols so TTS sounds like a natural human child speaking
export function cleanTextForHumanSpeech(rawText) {
  if (!rawText) return '';
  return String(rawText)
    .replace(/```[\s\S]*?```/g, 'I made a code block for you!')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_~#]+/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function getBestHumanVoice() {
  if (cachedBestVoiceIdentifier) return cachedBestVoiceIdentifier;
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    if (!voices || voices.length === 0) return null;

    const enVoices = voices.filter((v) =>
      /^en[-_]/i.test(v.language || '')
    );
    const pool = enVoices.length > 0 ? enVoices : voices;

    // Prefer lighter/younger female neural voices on Android (tpf, sfg, iob, iol)
    const scored = pool.map((v) => {
      const id = `${v.identifier || ''} ${v.name || ''}`.toLowerCase();
      let score = 0;
      if (/en[-_]us/i.test(v.language || '')) score += 20;
      if (
        v.quality === Speech.VoiceQuality?.Enhanced ||
        /enhanced|neural|natural|network/i.test(id)
      ) {
        score += 35;
      }
      if (/tpf|sfg|iob|iol|ana|ava|aria|jenny|samantha|female/i.test(id)) {
        score += 25;
      }
      return { voice: v, score };
    });

    scored.sort((a, b) => b.score - a.score);
    cachedBestVoiceIdentifier = scored[0]?.voice?.identifier || null;
    return cachedBestVoiceIdentifier;
  } catch {
    return null;
  }
}

export async function speakHumanReply(text, config = {}, force = false) {
  if (!text || (!config.enableVoiceTTS && !force)) return;
  const cleaned = cleanTextForHumanSpeech(text);
  if (!cleaned) return;

  try {
    Speech.stop();
    const preset =
      VOICE_PRESETS.find((p) => p.id === config.neuralAnimeVoiceId) ||
      VOICE_PRESETS[0];

    const pitch =
      typeof config.animeVoicePitchFactor === 'number'
        ? config.animeVoicePitchFactor
        : preset.pitch;
    const rate =
      typeof config.voiceRate === 'number' && config.voiceRate !== 0
        ? Math.max(0.75, Math.min(1.4, preset.rate + config.voiceRate * 0.04))
        : preset.rate;

    const bestVoice =
      config.deviceVoiceIdentifier || (await getBestHumanVoice());

    const options = {
      language: 'en-US',
      pitch,
      rate,
    };
    if (bestVoice) {
      options.voice = bestVoice;
    }

    Speech.speak(cleaned, options);
  } catch {}
}
