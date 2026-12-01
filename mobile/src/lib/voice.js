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
let voiceResolved = false;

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
  if (voiceResolved) return cachedBestVoiceIdentifier;
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    voiceResolved = true;
    if (!voices || voices.length === 0) return null;

    // Never pick Android "-network" voices — they silently fail when selected explicitly
    const localEnglish = voices.filter((v) => {
      const id = `${v.identifier || ''} ${v.name || ''}`.toLowerCase();
      return (
        /^en[-_]/i.test(v.language || '') &&
        !id.includes('network') &&
        /-local\b/i.test(id)
      );
    });

    if (localEnglish.length === 0) {
      cachedBestVoiceIdentifier = null;
      return null;
    }

    const scored = localEnglish.map((v) => {
      const id = `${v.identifier || ''} ${v.name || ''}`.toLowerCase();
      let score = 0;
      if (/en[-_]us/i.test(v.language || '')) score += 20;
      if (/tpf|sfg|iob|iol|ana|ava|aria|jenny|samantha|female/i.test(id)) {
        score += 30;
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

export async function speakHumanReply(
  text,
  config = {},
  force = false,
  onStatus = null
) {
  if (!text || (!config.enableVoiceTTS && !force)) return;
  const cleaned = cleanTextForHumanSpeech(text);
  if (!cleaned) return;

  try {
    await Speech.stop().catch(() => {});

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

    const baseOptions = {
      language: 'en',
      pitch,
      rate,
      volume: 1.0,
    };

    const options = {
      ...baseOptions,
      ...(bestVoice ? { voice: bestVoice } : {}),
      onStart: () => onStatus?.('🔊 Speaking...'),
      onDone: () => onStatus?.('✅ Voice played!'),
      onError: (err) => {
        if (bestVoice) {
          cachedBestVoiceIdentifier = null;
          voiceResolved = true;
          onStatus?.('⚠️ Retrying with default system voice...');
          Speech.speak(cleaned, {
            ...baseOptions,
            onStart: () => onStatus?.('🔊 Speaking (default voice)...'),
            onDone: () => onStatus?.('✅ Voice played!'),
            onError: (fallbackErr) =>
              onStatus?.(
                `❌ TTS error: ${fallbackErr?.message || 'Check Android TTS engine'}`
              ),
          });
        } else {
          onStatus?.(
            `❌ TTS error: ${err?.message || 'Check Android TTS engine'}`
          );
        }
      },
    };

    Speech.speak(cleaned, options);
  } catch (err) {
    onStatus?.(`❌ TTS exception: ${err?.message || 'Unknown error'}`);
  }
}
