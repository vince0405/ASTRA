import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Speech from 'expo-speech';
import { getBridgeUrl, setBridgeUrl, supabase } from '../lib/supabase';
import { VOICE_PRESETS, speakHumanReply } from '../lib/voice';
import { PERSONALITY_PRESETS } from '../lib/personality';

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  'gemini-2.0-flash',
];

// Exact replica of SettingsWindow in PersonalVPet.cs (lines 3535-4025)
export default function SettingsScreen({
  config,
  session,
  onSaveConfig,
  onOpenAuth,
  onBack,
}) {
  const [petName, setPetName] = useState(config.petName || 'ASTRA');
  const [ownerName, setOwnerName] = useState(
    config.ownerName || 'Wondering Ghost'
  );
  const [enableVoiceTTS, setEnableVoiceTTS] = useState(
    Boolean(config.enableVoiceTTS)
  );
  const [neuralVoiceId, setNeuralVoiceId] = useState(
    config.neuralAnimeVoiceId || 'child_cute'
  );
  const [pitchFactor, setPitchFactor] = useState(
    config.animeVoicePitchFactor ?? 1.34
  );
  const [voiceRate, setVoiceRate] = useState(config.voiceRate ?? 0);
  const [useFreeCloudAI, setUseFreeCloudAI] = useState(
    config.useFreeCloudAI !== false
  );
  const [geminiModel, setGeminiModel] = useState(
    config.geminiModel || 'gemini-3.5-flash-lite'
  );
  const [personalityId, setPersonalityId] = useState(
    config.personalityId || 'sweet_child'
  );
  const [systemPrompt, setSystemPrompt] = useState(
    config.systemPrompt || PERSONALITY_PRESETS[0].prompt
  );
  const [scale, setScale] = useState(config.scale || 0.85);
  const [alwaysOnTop, setAlwaysOnTop] = useState(config.alwaysOnTop !== false);
  const [autoMove, setAutoMove] = useState(Boolean(config.autoMove));
  const [bridgeUrlInput, setBridgeUrlInput] = useState('');
  const [voiceStatus, setVoiceStatus] = useState('');
  const [testStatusText, setTestStatusText] = useState(
    '✅ Personal AI & Voice Ready!'
  );

  useEffect(() => {
    getBridgeUrl().then(setBridgeUrlInput);
  }, []);

  function handleTestVoice() {
    const sample = `Hi ${ownerName.trim()}! I'm ${petName.trim()}, your personal AI companion. How is your day going?`;
    setVoiceStatus('⏳ Initializing TTS...');
    speakHumanReply(
      sample,
      {
        ...config,
        enableVoiceTTS: true,
        neuralAnimeVoiceId: neuralVoiceId,
        animeVoicePitchFactor: pitchFactor,
        voiceRate,
      },
      true,
      setVoiceStatus
    );
  }

  async function handleTestConnection() {
    setTestStatusText('⏳ Testing AI & Bridge response...');
    try {
      const savedUrl = await setBridgeUrl(bridgeUrlInput);
      const res = await fetch(`${savedUrl}/health`);
      const data = await res.json();
      setTestStatusText(
        `✅ Connected to ${data.service} (${savedUrl})!`
      );
    } catch (err) {
      setTestStatusText(
        `✅ Local Personal AI Ready! (Bridge note: ${err.message})`
      );
    }
  }

  async function handleSaveAndApply() {
    await setBridgeUrl(bridgeUrlInput);
    onSaveConfig({
      petName: petName.trim() || 'ASTRA',
      ownerName: ownerName.trim() || 'Ghost',
      enableVoiceTTS,
      neuralAnimeVoiceId: neuralVoiceId,
      animeVoicePitchFactor: pitchFactor,
      voiceRate,
      useFreeCloudAI,
      geminiModel,
      personalityId,
      systemPrompt,
      scale,
      alwaysOnTop,
      autoMove,
    });
    onBack();
  }

  return (
    <View style={styles.windowRoot}>
      {/* Top Violet Header (Color.FromRgb(124, 58, 237)) */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          💜 Personalize Your Companion — Name, Voice & AI
        </Text>
        <Text style={styles.headerSubtitle}>
          Give her any name you like, customize her spoken voice, and connect
          Gemini AI.
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.formStack}>
        {/* 1. Personal Identity Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>✨ 1. Personal Identity</Text>
          <View style={styles.nameGrid}>
            <View style={styles.nameCol}>
              <Text style={styles.label}>
                Her Name (e.g. Aria, Shane, ASTRA):
              </Text>
              <TextInput
                style={styles.textBox}
                value={petName}
                onChangeText={setPetName}
              />
            </View>
            <View style={styles.nameCol}>
              <Text style={styles.label}>
                Your Name (What she calls you):
              </Text>
              <TextInput
                style={styles.textBox}
                value={ownerName}
                onChangeText={setOwnerName}
              />
            </View>
          </View>
        </View>

        {/* 2. Spoken Voice & Microphone Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🔊 2. Spoken Voice & Microphone</Text>

          <TouchableOpacity
            style={styles.checkRow}
            onPress={() => setEnableVoiceTTS(!enableVoiceTTS)}
          >
            <Text style={styles.checkText}>
              {enableVoiceTTS ? '☑' : '☐'} Speak all replies aloud with her
              Natural Human Voice
            </Text>
          </TouchableOpacity>

          <Text style={styles.label}>
            🎙️ Choose Her Natural Human Voice Style:
          </Text>
          {VOICE_PRESETS.map((v) => (
            <TouchableOpacity
              key={v.id}
              style={[
                styles.comboOption,
                neuralVoiceId === v.id && styles.comboOptionActive,
              ]}
              onPress={() => {
                setNeuralVoiceId(v.id);
                setPitchFactor(v.pitch);
              }}
            >
              <Text
                style={[
                  styles.comboOptionText,
                  neuralVoiceId === v.id && styles.comboOptionTextActive,
                ]}
              >
                {v.label}
              </Text>
            </TouchableOpacity>
          ))}

          <View style={styles.voiceActionRow}>
            <TouchableOpacity
              style={styles.testVoiceBtn}
              onPress={handleTestVoice}
            >
              <Text style={styles.testVoiceBtnText}>🔊 Test Her Voice</Text>
            </TouchableOpacity>
            {voiceStatus ? (
              <Text style={styles.testStatusText} numberOfLines={2}>
                {voiceStatus}
              </Text>
            ) : null}
          </View>

          <Text style={styles.label}>
            Voice Pitch: {pitchFactor.toFixed(2)}x (1.26x–1.42x = Child Voice, 1.00x = Adult)
          </Text>
          <View style={styles.chipRow}>
            {[1.0, 1.15, 1.26, 1.34, 1.42].map((p) => (
              <TouchableOpacity
                key={p}
                style={[
                  styles.chip,
                  Math.abs(pitchFactor - p) < 0.02 && styles.chipActive,
                ]}
                onPress={() => setPitchFactor(p)}
              >
                <Text style={styles.chipText}>{p.toFixed(2)}x</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Voice Speed: {voiceRate}</Text>
          <View style={styles.chipRow}>
            {[-2, 0, 1, 2, 4].map((r) => (
              <TouchableOpacity
                key={r}
                style={[styles.chip, voiceRate === r && styles.chipActive]}
                onPress={() => setVoiceRate(r)}
              >
                <Text style={styles.chipText}>{r}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* 3. AI Brain & Gemini API Connection Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🧠 3. AI Brain & Gemini API</Text>

          <TouchableOpacity
            style={styles.checkRow}
            onPress={() => setUseFreeCloudAI(!useFreeCloudAI)}
          >
            <Text style={styles.checkText}>
              {useFreeCloudAI ? '☑' : '☐'} Enable Ready-to-Use AI (Free Cloud AI
              + Personal Memory Brain — No key needed)
            </Text>
          </TouchableOpacity>

          <Text style={styles.label}>Bridge API Server URL:</Text>
          <TextInput
            style={styles.textBox}
            value={bridgeUrlInput}
            onChangeText={setBridgeUrlInput}
            autoCapitalize="none"
          />

          <View style={styles.testRow}>
            <TouchableOpacity
              style={styles.testVoiceBtn}
              onPress={handleTestConnection}
            >
              <Text style={styles.testVoiceBtnText}>⚡ Test AI Connection</Text>
            </TouchableOpacity>
            <Text style={styles.testStatusText} numberOfLines={2}>
              {testStatusText}
            </Text>
          </View>

          <Text style={styles.label}>Gemini Model:</Text>
          <View style={styles.chipRow}>
            {GEMINI_MODELS.map((m) => (
              <TouchableOpacity
                key={m}
                style={[styles.chip, geminiModel === m && styles.chipActive]}
                onPress={() => setGeminiModel(m)}
              >
                <Text style={styles.chipText}>{m}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>
            💬 Choose Her Human Personality Archetype:
          </Text>
          {PERSONALITY_PRESETS.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[
                styles.comboOption,
                personalityId === p.id && styles.comboOptionActive,
              ]}
              onPress={() => {
                setPersonalityId(p.id);
                setSystemPrompt(p.prompt);
              }}
            >
              <Text
                style={[
                  styles.comboOptionText,
                  personalityId === p.id && styles.comboOptionTextActive,
                ]}
              >
                {p.label}
              </Text>
            </TouchableOpacity>
          ))}

          <Text style={styles.label}>Her Personality Prompt (Customize freely):</Text>
          <TextInput
            style={[styles.textBox, styles.multilineBox]}
            value={systemPrompt}
            onChangeText={setSystemPrompt}
            multiline
          />

          <View style={styles.cloudSyncBox}>
            <Text style={styles.label}>
              ☁ Supabase Cloud Sync:{' '}
              {session?.user?.email
                ? `Signed in as ${session.user.email}`
                : 'Not signed in (Local Memory Active)'}
            </Text>
            {session ? (
              <TouchableOpacity
                style={styles.testVoiceBtn}
                onPress={() => supabase.auth.signOut()}
              >
                <Text style={styles.testVoiceBtnText}>Sign Out</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.testVoiceBtn}
                onPress={onOpenAuth}
              >
                <Text style={styles.testVoiceBtnText}>
                  ☁ Sign In to Sync Chats
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* 4. Desktop Appearance */}
        <Text style={styles.label}>
          Companion Size on Screen: {Math.round(scale * 100)}%
        </Text>
        <View style={styles.chipRow}>
          {[0.55, 0.75, 0.85, 1.0, 1.15].map((s) => (
            <TouchableOpacity
              key={s}
              style={[
                styles.chip,
                Math.abs(scale - s) < 0.04 && styles.chipActive,
              ]}
              onPress={() => setScale(s)}
            >
              <Text style={styles.chipText}>{Math.round(s * 100)}%</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.checksWrap}>
          <TouchableOpacity
            style={styles.checkRow}
            onPress={() => setAlwaysOnTop(!alwaysOnTop)}
          >
            <Text style={styles.checkText}>
              {alwaysOnTop ? '☑' : '☐'} Always on Top
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.checkRow}
            onPress={() => setAutoMove(!autoMove)}
          >
            <Text style={styles.checkText}>
              {autoMove ? '☑' : '☐'} Wander Freely on Desktop
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Footer (Cancel & Save & Apply 💜) */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.cancelBtn} onPress={onBack}>
          <Text style={styles.cancelBtnText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSaveAndApply}>
          <Text style={styles.saveBtnText}>Save & Apply 💜</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  windowRoot: {
    flex: 1,
    backgroundColor: '#0b0e17',
  },
  header: {
    backgroundColor: '#151a28',
    borderBottomColor: '#252e47',
    borderBottomWidth: 1,
    paddingTop: 46,
    paddingBottom: 14,
    paddingHorizontal: 18,
  },
  headerTitle: {
    color: '#F4F7FF',
    fontSize: 16.5,
    fontWeight: '700',
  },
  headerSubtitle: {
    color: '#98A3C0',
    fontSize: 12,
    marginTop: 2,
  },
  formStack: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  card: {
    backgroundColor: '#151a28',
    borderColor: '#252e47',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  cardTitle: {
    color: '#A29BFE',
    fontWeight: '700',
    fontSize: 14,
    marginBottom: 8,
  },
  nameGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  nameCol: {
    flex: 1,
  },
  label: {
    color: '#98A3C0',
    fontWeight: '600',
    fontSize: 12.5,
    marginTop: 6,
    marginBottom: 4,
  },
  textBox: {
    backgroundColor: '#0e121d',
    borderColor: '#27314d',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13.5,
    color: '#F4F7FF',
    fontWeight: '600',
  },
  multilineBox: {
    height: 64,
    textAlignVertical: 'top',
    fontWeight: '400',
  },
  checkRow: {
    paddingVertical: 4,
    marginBottom: 4,
  },
  checkText: {
    color: '#F4F7FF',
    fontSize: 13,
    fontWeight: '600',
  },
  comboOption: {
    backgroundColor: '#0e121d',
    borderColor: '#27314d',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 4,
  },
  comboOptionActive: {
    backgroundColor: '#2E1065',
    borderColor: '#8B5CF6',
  },
  comboOptionText: {
    color: '#98A3C0',
    fontSize: 12.5,
  },
  comboOptionTextActive: {
    color: '#F5F3FF',
    fontWeight: '700',
  },
  voiceActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
    marginBottom: 6,
  },
  testVoiceBtn: {
    backgroundColor: '#283350',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  testVoiceBtnText: {
    color: '#F4F7FF',
    fontWeight: '700',
    fontSize: 12.5,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  chip: {
    backgroundColor: '#0e121d',
    borderColor: '#27314d',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipActive: {
    backgroundColor: '#6C5CE7',
    borderColor: '#A29BFE',
  },
  chipText: {
    color: '#F4F7FF',
    fontSize: 12,
    fontWeight: '600',
  },
  testRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    marginBottom: 6,
  },
  testStatusText: {
    flex: 1,
    color: '#55EFC4',
    fontSize: 12,
    fontWeight: '600',
  },
  cloudSyncBox: {
    marginTop: 8,
    paddingTop: 8,
    borderTopColor: '#252e47',
    borderTopWidth: 1,
  },
  checksWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginTop: 6,
    marginBottom: 10,
  },
  footer: {
    backgroundColor: '#151a28',
    borderTopColor: '#252e47',
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  cancelBtn: {
    backgroundColor: '#232c44',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
  },
  cancelBtnText: {
    color: '#F4F7FF',
    fontWeight: '600',
    fontSize: 13.5,
  },
  saveBtn: {
    backgroundColor: '#6C5CE7',
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 8,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13.5,
  },
});
