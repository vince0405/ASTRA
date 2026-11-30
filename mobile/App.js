import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getBridgeUrl, supabase } from './src/lib/supabase';
import { generateUuid } from './src/lib/uuid';
import { INITIAL_DESKTOP_MEMORY } from './src/lib/initialDesktopMemory';
import {
  PERSONALITY_PRESETS,
  buildHumanSystemPrompt,
  generateHumanAwareFastReply,
} from './src/lib/personality';
import PetCompanionScreen from './src/screens/PetCompanionScreen';
import ChatScreen from './src/screens/ChatScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import AuthScreen from './src/screens/AuthScreen';

const CONFIG_STORAGE_KEY = 'personal_vpet_config_v4';
const MEMORY_STORAGE_KEY = 'personal_vpet_memory_v2';

const DEFAULT_CONFIG = {
  petName: INITIAL_DESKTOP_MEMORY.PetName || 'ASTRA',
  ownerName: INITIAL_DESKTOP_MEMORY.OwnerName || 'Wondering Ghost',
  geminiModel: 'gemini-3.5-flash-lite',
  useFreeCloudAI: true,
  systemPrompt:
    "You are ASTRA, a warm, affectionate, witty, and deeply personal AI companion living right on your owner's screen. Speak naturally, warmly, and conversationally!",
  scale: 0.85,
  alwaysOnTop: true,
  autoMove: false,
  enableVoiceTTS: true,
  neuralAnimeVoiceId: 'child_cute',
  voiceRate: 0,
  voiceVolume: 100,
  animeVoicePitchFactor: 1.34,
  mood: 'Happy',
};

const DEFAULT_MEMORY = {
  petName: INITIAL_DESKTOP_MEMORY.PetName || 'ASTRA',
  ownerName: INITIAL_DESKTOP_MEMORY.OwnerName || 'Wondering Ghost',
  firstMetDate: INITIAL_DESKTOP_MEMORY.FirstMetDate || '2026-11-30',
  totalConversations: INITIAL_DESKTOP_MEMORY.TotalConversations || 59,
  personalMemories: INITIAL_DESKTOP_MEMORY.PersonalMemories || [],
  todoNotes: INITIAL_DESKTOP_MEMORY.TodoNotes || [],
  savedChatHistory: (INITIAL_DESKTOP_MEMORY.SavedChatHistory || []).map(
    (entry, idx) => ({
      id: `desktop-${idx}`,
      role: entry.Role === 'model' ? 'assistant' : 'user',
      content: entry.Text,
      timeStr: entry.TimeStr,
    })
  ),
};

// Replicates CheckPersonalCommandsAndMemory + GeneratePersonalOfflineReply from PersonalVPet.cs
function checkPersonalCommandsAndMemory(cfg, mem, msg) {
  const clean = msg.trim();
  const lower = clean.toLowerCase();

  // 1. Change Pet's Name: "Your name is <Name>"
  const mPet = clean.match(
    /^(?:your name is|i'll call you|i will call you|rename you to|now your name is)\s+([A-Za-z0-9_ -]{2,25})[.!\\]*$/i
  );
  if (mPet) {
    const newPetName = mPet[1].trim();
    return {
      updateConfig: { petName: newPetName },
      reply: `I love that name! From now on, my name is ${newPetName}! I've saved it to my personal memory.`,
    };
  }

  // 2. Change Owner's Name: "Call me <Name>"
  const mOwner = clean.match(
    /^(?:my name is|call me|just call me)\s+([A-Za-z0-9_ -]{2,25})[.!\\]*$/i
  );
  if (mOwner) {
    const newOwner = mOwner[1].trim().replace(/\s+not\s+.*$/i, '');
    return {
      updateConfig: { ownerName: newOwner },
      reply: `Nice to meet you properly, ${newOwner}! I'll always call you ${newOwner} from now on.`,
    };
  }

  // 3. Remember a personal fact: "Remember that <fact>"
  const mRem = clean.match(/^remember(?:\s+that)?\s+(.+)$/i);
  if (mRem) {
    const fact = mRem[1].trim();
    return {
      addMemory: fact,
      reply: `I'll keep that in my heart and my Brain-Agent database, ${cfg.ownerName}: "${fact}"!`,
    };
  }

  // 4. Add a personal reminder / note: "Remind me to <text>"
  const mNote = clean.match(
    /^(?:add note|note to self|remind me to|add todo)\s+(.+)$/i
  );
  if (mNote) {
    const note = mNote[1].trim();
    return {
      addTodo: `${note} (${new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })})`,
      action: 'code',
      reply: `I've jotted that down in your personal notes, ${cfg.ownerName}: "${note}".`,
    };
  }

  if (
    /\b(my notes|my reminders|my todo|what did you remember|what do you remember)\b/.test(
      lower
    )
  ) {
    const lines = [];
    if (mem.personalMemories?.length > 0) {
      lines.push('💭 Things I remember about you:');
      mem.personalMemories.forEach((f) => lines.push('• ' + f));
    }
    if (mem.todoNotes?.length > 0) {
      if (lines.length > 0) lines.push('');
      lines.push('📝 Your saved notes & reminders:');
      mem.todoNotes.forEach((n) => lines.push('• ' + n));
    }
    return {
      reply:
        lines.join('\n') ||
        'You haven\'t asked me to save any personal notes yet! Just say "Remember that..." or "Remind me to..." anytime.',
    };
  }

  // 5. Companion animations triggered naturally by conversation
  if (/\b(go to sleep|take a nap|sleep now|goodnight|bedtime)\b/.test(lower)) {
    return {
      action: 'sleep',
      loop: true,
      reply: `Goodnight, ${cfg.ownerName}~ I'll rest right here on your screen. Wake me anytime you need me!`,
    };
  }
  if (/\b(dance|sing|listen to music|play music)\b/.test(lower)) {
    return {
      action: 'music',
      loop: true,
      reply: `Let's vibe to some music together, ${cfg.ownerName}~ 🎵`,
    };
  }
  if (/\b(have a snack|eat something|have some cake|^eat$)\b/.test(lower)) {
    return {
      action: 'eat',
      loop: false,
      reply: `Mmm, thank you for sharing a snack with me, ${cfg.ownerName}!`,
    };
  }
  if (
    /\b(drink some water|have a drink|milk tea|coffee|^drink$)\b/.test(lower)
  ) {
    return {
      action: 'drink',
      loop: false,
      reply: `Cheers, ${cfg.ownerName}! Don't forget to stay hydrated too~`,
    };
  }
  if (/\b(walk around|stretch your legs|^walk$)\b/.test(lower)) {
    return {
      action: 'walk',
      reply: 'Taking a little walk across your screen~',
    };
  }
  if (/\b(^study$|study hard)\b/.test(lower)) {
    return {
      action: 'study',
      loop: true,
      reply: `Time to hit the virtual books, ${cfg.ownerName}! What are we studying tonight?`,
    };
  }

  // 6. Emotionally-aware & time-of-day human fast-path (greetings, feelings, identity)
  const humanFastReply = generateHumanAwareFastReply(cfg, mem, clean);
  if (humanFastReply) {
    return {
      reply: humanFastReply,
      engine: 'Human Personality',
    };
  }

  return null;
}

export default function App() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [memory, setMemory] = useState(DEFAULT_MEMORY);
  const [session, setSession] = useState(null);
  const [conversationId, setConversationId] = useState(() => generateUuid());
  const [activeScreen, setActiveScreen] = useState('pet'); // 'pet' | 'chat' | 'settings' | 'auth'
  const [sending, setSending] = useState(false);
  const [statusBadgeText, setStatusBadgeText] = useState(
    `💜 ${DEFAULT_CONFIG.petName}`
  );
  const [latestSpeech, setLatestSpeech] = useState(null);

  // Load persisted config & memory
  useEffect(() => {
    AsyncStorage.getItem(CONFIG_STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          setConfig((prev) => ({ ...prev, ...parsed }));
          if (parsed.petName) setStatusBadgeText(`💜 ${parsed.petName}`);
        }
      })
      .catch(() => {});

    AsyncStorage.getItem(MEMORY_STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.savedChatHistory?.length) {
            setMemory((prev) => ({ ...prev, ...parsed }));
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleUpdateConfig = useCallback((partial) => {
    setConfig((prev) => {
      const next = { ...prev, ...partial };
      AsyncStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(next)).catch(
        () => {}
      );
      setStatusBadgeText(`💜 ${next.petName}`);
      return next;
    });
  }, []);

  // Supabase Auth session & Realtime messages sync
  const loadSupabaseConversation = useCallback(async (currentSession) => {
    if (!currentSession?.user?.id) return;
    try {
      const { data: convs } = await supabase
        .from('conversations')
        .select('id, title')
        .is('deleted_at', null)
        .order('updated_at', { ascending: false })
        .limit(1);

      let targetId = convs?.[0]?.id;
      if (!targetId) {
        targetId = generateUuid();
        await supabase.from('conversations').upsert(
          {
            id: targetId,
            user_id: currentSession.user.id,
            title: 'ASTRA Companion Chat',
          },
          { onConflict: 'id' }
        );
      }
      setConversationId(targetId);

      const { data: msgs } = await supabase
        .from('messages')
        .select('id, role, content, created_at')
        .eq('conversation_id', targetId)
        .is('deleted_at', null)
        .order('created_at', { ascending: true });

      if (msgs && msgs.length > 0) {
        setMemory((prev) => ({
          ...prev,
          savedChatHistory: [
            ...DEFAULT_MEMORY.savedChatHistory,
            ...msgs.map((m) => ({
              id: m.id,
              role: m.role,
              content: m.content,
            })),
          ],
        }));
      }
    } catch {}
  }, []);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data: { session: s } }) => {
        setSession(s);
        if (s) loadSupabaseConversation(s);
      })
      .catch(() => {});

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (s) {
        loadSupabaseConversation(s);
        setActiveScreen('pet');
      }
    });

    return () => subscription.unsubscribe();
  }, [loadSupabaseConversation]);

  // Replicates AskCompanionAsync in PersonalVPet.cs (lines 3164-3245)
  const handleAskCompanion = useCallback(
    async (question) => {
      if (!question.trim() || sending) return;

      setSending(true);
      setStatusBadgeText(`💜 ${config.petName} is thinking... 💭`);
      setLatestSpeech({
        text: `Thinking about: "${
          question.length > 60 ? question.slice(0, 60) + '...' : question
        }"`,
        duration: 0,
        speak: false,
        state: 'think',
      });

      const localCmd = checkPersonalCommandsAndMemory(config, memory, question);
      if (localCmd?.updateConfig) {
        handleUpdateConfig(localCmd.updateConfig);
      }

      let replyText = localCmd?.reply || null;
      let engineUsed = localCmd?.engine || 'Personal Memory';
      let triggerAction = localCmd?.action || null;
      let triggerLoop = Boolean(localCmd?.loop);

      const userMsgId = generateUuid();
      const assistantMsgId = generateUuid();

      const fullSystemInstruction = buildHumanSystemPrompt(config, memory);

      if (!replyText) {
        try {
          const bridgeUrl = await getBridgeUrl();
          if (session?.access_token) {
            const res = await fetch(`${bridgeUrl}/chat`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${session.access_token}`,
              },
              body: JSON.stringify({
                conversation_id: conversationId,
                message_id: userMsgId,
                assistant_message_id: assistantMsgId,
                content: question,
                title: question.slice(0, 60),
                system_instruction: fullSystemInstruction,
              }),
            });
            if (res.ok) {
              const payload = await res.json();
              replyText = payload?.assistant_message?.content;
              engineUsed = 'Gemini AI';
            }
          }
        } catch {}
      }

      // Free Cloud AI fallback with full Human Personality & Memory prompt
      if (!replyText && config.useFreeCloudAI) {
        try {
          const historyMsgs = (memory.savedChatHistory || [])
            .slice(-10)
            .map((h) => ({
              role: h.role === 'assistant' ? 'assistant' : 'user',
              content: h.content,
            }));
          const res = await fetch('https://text.pollinations.ai/openai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: 'openai',
              messages: [
                {
                  role: 'system',
                  content: fullSystemInstruction,
                },
                ...historyMsgs,
                { role: 'user', content: question },
              ],
            }),
          });
          if (res.ok) {
            const rawText = await res.text();
            try {
              const data = JSON.parse(rawText);
              replyText =
                data?.choices?.[0]?.message?.content?.trim() || null;
            } catch {
              if (rawText && !rawText.trim().startsWith('{')) {
                replyText = rawText.trim();
              }
            }
            if (replyText) engineUsed = 'Human AI';
          }
        } catch {}
      }

      if (!replyText) {
        replyText = `I'm always here listening, ${config.ownerName}! You can also tell me "Remember that..." or "Remind me to..." and I'll keep track of it for you.`;
        engineUsed = 'Personal Companion';
      }

      const userEntry = {
        id: userMsgId,
        role: 'user',
        content: question,
        timeStr: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      const assistantEntry = {
        id: assistantMsgId,
        role: 'assistant',
        content: replyText,
        timeStr: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      setMemory((prev) => {
        const nextMemories = localCmd?.addMemory
          ? [...(prev.personalMemories || []), localCmd.addMemory]
          : prev.personalMemories || [];
        const nextTodos = localCmd?.addTodo
          ? [...(prev.todoNotes || []), localCmd.addTodo]
          : prev.todoNotes || [];
        const nextHistory = [
          ...(prev.savedChatHistory || []),
          userEntry,
          assistantEntry,
        ].slice(-120);
        const updated = {
          ...prev,
          personalMemories: nextMemories,
          todoNotes: nextTodos,
          totalConversations: (prev.totalConversations || 0) + 1,
          savedChatHistory: nextHistory,
        };
        AsyncStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(updated)).catch(
          () => {}
        );
        return updated;
      });

      if (session?.user?.id && engineUsed !== 'Gemini AI') {
        supabase
          .from('messages')
          .upsert(
            [
              {
                id: userMsgId,
                conversation_id: conversationId,
                role: 'user',
                content: question,
              },
              {
                id: assistantMsgId,
                conversation_id: conversationId,
                role: 'assistant',
                content: replyText,
              },
            ],
            { onConflict: 'id' }
          )
          .catch(() => {});
      }

      const activePetName = localCmd?.updateConfig?.petName || config.petName;
      setStatusBadgeText(`💜 ${activePetName} (${engineUsed})`);
      const displayDuration = Math.min(
        35,
        Math.max(12, replyText.length / 10.0)
      );
      setLatestSpeech({
        text: replyText,
        duration: displayDuration,
        speak: true,
        state: 'say',
        action: triggerAction,
        loop: triggerLoop,
      });
      setSending(false);
    },
    [config, conversationId, handleUpdateConfig, memory, sending, session]
  );

  const handleClearChat = useCallback(() => {
    setMemory((prev) => {
      const updated = { ...prev, savedChatHistory: [] };
      AsyncStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(updated)).catch(
        () => {}
      );
      return updated;
    });
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {activeScreen === 'auth' ? (
        <AuthScreen onBack={() => setActiveScreen('pet')} />
      ) : activeScreen === 'chat' ? (
        <ChatScreen
          config={config}
          memory={memory}
          messages={memory.savedChatHistory || []}
          sending={sending}
          onSendMessage={handleAskCompanion}
          onClearChat={handleClearChat}
          onOpenSettings={() => setActiveScreen('settings')}
          onBack={() => setActiveScreen('pet')}
        />
      ) : activeScreen === 'settings' ? (
        <SettingsScreen
          config={config}
          session={session}
          onSaveConfig={handleUpdateConfig}
          onOpenAuth={() => setActiveScreen('auth')}
          onBack={() => setActiveScreen('pet')}
        />
      ) : (
        <PetCompanionScreen
          config={config}
          memory={memory}
          onUpdateConfig={handleUpdateConfig}
          onSendMessage={handleAskCompanion}
          sending={sending}
          latestSpeech={latestSpeech}
          statusBadgeText={statusBadgeText}
          onOpenFullChat={() => setActiveScreen('chat')}
          onOpenSettings={() => setActiveScreen('settings')}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0e091c',
  },
});
