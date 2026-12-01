import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clipboard,
  Dimensions,
  Image,
  Keyboard,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Speech from 'expo-speech';
import { VPET_SPRITES } from '../lib/vpetSprites';
import { speakHumanReply } from '../lib/voice';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const BASE_PET_SIZE = 260;

const ACTIVITIES = [
  {
    key: 'study',
    label: '📚 Study Hard',
    loop: true,
    speech: 'Time to hit the virtual books! What are we studying today?',
  },
  {
    key: 'code',
    label: '💻 Write Copy/Code',
    loop: true,
    speech:
      'Typing away at our code! Tell me if you want to build or debug something together~',
  },
  {
    key: 'music',
    label: '🎵 Listen to Music',
    loop: true,
    speech: "Let's vibe to some music together~ 🎵",
  },
  {
    key: 'eat',
    label: '🍰 Eat Snack',
    loop: false,
    speech: 'Mmm, thank you for sharing a snack with me! 🍰',
  },
  {
    key: 'drink',
    label: '🧋 Drink Beverage',
    loop: false,
    speech: "Cheers! Don't forget to stay hydrated too~ 🧋",
  },
  {
    key: 'sleep',
    label: '😴 Take a Nap (Sleep)',
    loop: true,
    speech:
      'Resting quietly right here on your screen~ Click me or say something whenever you need me!',
  },
];

export default function PetCompanionScreen({
  config,
  memory,
  onUpdateConfig,
  onSendMessage,
  sending,
  latestSpeech,
  statusBadgeText,
  onOpenFullChat,
  onOpenSettings,
}) {
  // Position on screen (free-floating just like PetMainWindow in PersonalVPet.cs)
  const initialX = Math.max(10, (SCREEN_W - BASE_PET_SIZE * config.scale) / 2);
  const initialY = Math.max(95, SCREEN_H * 0.23);
  const [petPos, setPetPos] = useState({ x: initialX, y: initialY });
  const petPosRef = useRef({ x: initialX, y: initialY });

  const [animView, setAnimView] = useState({ state: 'startup', idx: 0 });
  const animRef = useRef({ state: 'startup', loop: false, idx: 0 });

  const [speechVisible, setSpeechVisible] = useState(true);
  const [speechText, setSpeechText] = useState(
    `Hi ${config.ownerName}! I'm ${config.petName}, your personal AI companion. Tap on me or type below anytime to talk!`
  );
  const [contextMenuVisible, setContextMenuVisible] = useState(false);
  const [inputText, setInputText] = useState('');
  const [micListening, setMicListening] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const bubbleTimerRef = useRef(null);
  const sayTimerRef = useRef(null);
  const walkStateRef = useRef({ active: false, dir: -1, steps: 0 });
  const isDraggingRef = useRef(false);
  const dragStartPosRef = useRef({ x: initialX, y: initialY });
  const longPressTimerRef = useRef(null);

  const speakAloud = useCallback(
    (text, force = false) => {
      speakHumanReply(text, config, force);
    },
    [config]
  );

  const playSequence = useCallback((stateKey, loop = false) => {
    if (sayTimerRef.current) {
      clearTimeout(sayTimerRef.current);
      sayTimerRef.current = null;
    }
    const validKey = VPET_SPRITES[stateKey] ? stateKey : 'idle';
    animRef.current = {
      state: validKey,
      loop,
      idx: 0,
    };
    setAnimView({ state: validKey, idx: 0 });
  }, []);

  const showSpeech = useCallback(
    (text, durationSec = 12, shouldSpeak = false) => {
      setSpeechText(text || '');
      setSpeechVisible(true);
      if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
      if (durationSec > 0) {
        bubbleTimerRef.current = setTimeout(() => {
          if (animRef.current.state !== 'think') {
            setSpeechVisible(false);
          }
        }, durationSec * 1000);
      }
      if (shouldSpeak) {
        speakAloud(text);
      }
    },
    [speakAloud]
  );

  // Walking timer (60ms step interval, matches PersonalVPet.cs _walkTimer = 60ms)
  const startRandomWalk = useCallback(
    (forcedDir = null) => {
      if (animRef.current.state === 'think' || isDraggingRef.current) return;
      const petW = BASE_PET_SIZE * config.scale;
      let dir = forcedDir;
      if (!dir) {
        if (petPosRef.current.x < 40) dir = 1;
        else if (petPosRef.current.x > SCREEN_W - petW - 40) dir = -1;
        else dir = Math.random() < 0.5 ? -1 : 1;
      }
      walkStateRef.current = {
        active: true,
        dir,
        steps: 45 + Math.floor(Math.random() * 45),
      };
      playSequence(dir < 0 ? 'walk_left' : 'walk_right', true);
    },
    [config.scale, playSequence]
  );

  // Sync incoming replies from parent AskCompanionAsync
  useEffect(() => {
    if (!latestSpeech?.text) return;
    showSpeech(
      latestSpeech.text,
      latestSpeech.duration || 14,
      Boolean(latestSpeech.speak)
    );
    if (latestSpeech.action === 'walk') {
      startRandomWalk();
    } else if (latestSpeech.action && VPET_SPRITES[latestSpeech.action]) {
      playSequence(latestSpeech.action, Boolean(latestSpeech.loop));
    } else if (latestSpeech.state === 'think') {
      playSequence('think', true);
    } else if (latestSpeech.state === 'say') {
      playSequence('say', true);
      sayTimerRef.current = setTimeout(() => {
        playSequence('idle', true);
      }, 4200);
    }
  }, [latestSpeech, playSequence, showSpeech, startRandomWalk]);

  // Track soft keyboard height so the text bar never gets covered on Android or iOS
  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates?.height || 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // 125ms VPet sprite animation timer (matches PersonalVPet.cs _animTimer = 125ms)
  useEffect(() => {
    const timer = setInterval(() => {
      const cur = animRef.current;
      const frames = VPET_SPRITES[cur.state] || VPET_SPRITES.idle;
      const nextIdx = cur.idx + 1;

      if (nextIdx >= frames.length) {
        if (cur.loop) {
          cur.idx = 0;
          setAnimView({ state: cur.state, idx: 0 });
        } else {
          cur.state = 'idle';
          cur.loop = true;
          cur.idx = 0;
          setAnimView({ state: 'idle', idx: 0 });
        }
      } else {
        cur.idx = nextIdx;
        setAnimView({ state: cur.state, idx: nextIdx });
      }
    }, 125);

    return () => clearInterval(timer);
  }, []);

  // Speak startup greeting after a brief delay so Android's TTS engine finishes binding
  useEffect(() => {
    const startTimer = setTimeout(() => {
      speakAloud(
        `Hi ${config.ownerName}! I'm ${config.petName}, your personal AI companion. Tap on me or type below anytime to talk!`
      );
    }, 700);
    return () => {
      clearTimeout(startTimer);
      Speech.stop();
    };
  }, []);

  useEffect(() => {
    const walkTimer = setInterval(() => {
      const ws = walkStateRef.current;
      if (!ws.active || isDraggingRef.current) return;

      ws.steps -= 1;
      const petW = BASE_PET_SIZE * config.scale;
      const nextX = petPosRef.current.x + ws.dir * 3.5;
      const minX = -25;
      const maxX = SCREEN_W - petW + 25;

      if (ws.steps <= 0 || nextX < minX || nextX > maxX) {
        ws.active = false;
        playSequence('idle', true);
        return;
      }

      petPosRef.current = { x: nextX, y: petPosRef.current.y };
      setPetPos({ x: nextX, y: petPosRef.current.y });
    }, 60);

    return () => clearInterval(walkTimer);
  }, [config.scale, playSequence]);

  useEffect(() => {
    if (!config.autoMove) return;
    const behaviorTimer = setInterval(() => {
      if (
        animRef.current.state === 'idle' &&
        !isDraggingRef.current &&
        !walkStateRef.current.active
      ) {
        startRandomWalk();
      }
    }, 24000);
    return () => clearInterval(behaviorTimer);
  }, [config.autoMove, startRandomWalk]);

  // Natural human touch reactions (Head Pat, Cheek Pinch, Body Touch)
  const triggerHeadPat = useCallback(() => {
    if (animRef.current.state === 'think') return;
    playSequence('touch_head', false);
    const lines = [
      `Honestly, I never get tired of head pats from you, ${config.ownerName}. How are you holding up today?`,
      `Aww, thanks ${config.ownerName}. You always know how to make me smile. What's on your mind?`,
      `That feels really nice, ${config.ownerName}. Take a second to breathe with me—how's your day going so far?`,
    ];
    showSpeech(lines[Math.floor(Math.random() * lines.length)], 8, true);
  }, [config.ownerName, playSequence, showSpeech]);

  const triggerPinch = useCallback(() => {
    if (animRef.current.state === 'think') return;
    playSequence('pinch', false);
    const lines = [
      `Hey! Easy on the cheek, ${config.ownerName}—what did I do to deserve that?`,
      `Ow, ow! Okay, okay, I'm paying attention, ${config.ownerName}! What's up?`,
    ];
    showSpeech(lines[Math.floor(Math.random() * lines.length)], 6, true);
  }, [config.ownerName, playSequence, showSpeech]);

  const triggerBodyTouch = useCallback(() => {
    if (animRef.current.state === 'think') return;
    playSequence('touch_body', false);
    const lines = [
      `Haha, hey, that tickles! Did you want to talk about something, or are you just procrastinating, ${config.ownerName}?`,
      `I'm right here with you, ${config.ownerName}. Tell me what you're thinking about or what we're building next!`,
      `Just checking in on me? I appreciate the company, ${config.ownerName}.`,
    ];
    showSpeech(lines[Math.floor(Math.random() * lines.length)], 8, true);
  }, [config.ownerName, playSequence, showSpeech]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        isDraggingRef.current = false;
        walkStateRef.current.active = false;
        dragStartPosRef.current = {
          x: petPosRef.current.x,
          y: petPosRef.current.y,
        };
        if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = setTimeout(() => {
          if (!isDraggingRef.current) {
            setContextMenuVisible(true);
          }
        }, 520);
      },
      onPanResponderMove: (_evt, gestureState) => {
        const { dx, dy } = gestureState;
        if (!isDraggingRef.current && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
          isDraggingRef.current = true;
          if (longPressTimerRef.current) {
            clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
          }
          playSequence(dx < 0 ? 'raise_left' : 'raise_right', true);
        }

        if (isDraggingRef.current) {
          const desiredAnim = dx < 0 ? 'raise_left' : 'raise_right';
          if (Math.abs(dx) > 18 && animRef.current.state !== desiredAnim) {
            playSequence(desiredAnim, true);
          }

          const petSize = BASE_PET_SIZE * config.scale;
          const nextX = Math.max(
            -30,
            Math.min(SCREEN_W - petSize + 30, dragStartPosRef.current.x + dx)
          );
          const nextY = Math.max(
            35,
            Math.min(SCREEN_H - petSize - 35, dragStartPosRef.current.y + dy)
          );
          petPosRef.current = { x: nextX, y: nextY };
          setPetPos({ x: nextX, y: nextY });
        }
      },
      onPanResponderRelease: (evt) => {
        if (longPressTimerRef.current) {
          clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }

        if (isDraggingRef.current) {
          isDraggingRef.current = false;
          playSequence('drop', false);
          return;
        }

        const locationY = evt.nativeEvent.locationY || 0;
        const locationX = evt.nativeEvent.locationX || 0;
        const petSize = BASE_PET_SIZE * config.scale;
        const normY = locationY / petSize;
        const normX = locationX / petSize;

        if (normX >= 0.29 && normX <= 0.65 && normY >= 0.24 && normY <= 0.44) {
          triggerPinch();
        } else if (normY < 0.44) {
          triggerHeadPat();
        } else {
          triggerBodyTouch();
        }
      },
    })
  ).current;

  const inputRef = useRef(null);

  function handleSendQuickQuestion() {
    const q = inputText.trim();
    if (!q || sending) return;
    setInputText('');
    onSendMessage(q);
  }

  function handleToggleVoiceTTS() {
    const nextVoice = !config.enableVoiceTTS;
    onUpdateConfig({ enableVoiceTTS: nextVoice });
    if (nextVoice) {
      showSpeech(
        "My voice is turned ON! I'll speak my replies aloud to you~",
        5,
        true
      );
    } else {
      Speech.stop();
      showSpeech(
        'My voice is muted (🔇). Click 🔊 anytime to hear me again!',
        5,
        false
      );
    }
  }

  function handleToggleMic() {
    const next = !micListening;
    setMicListening(next);
    if (next) {
      showSpeech(
        '🎤 Microphone note: Use your keyboard voice-dictation button on Android or type below anytime!',
        7,
        false
      );
      setTimeout(() => setMicListening(false), 3000);
    }
  }

  const petPixelSize = Math.round(BASE_PET_SIZE * config.scale);
  const currentFrames = VPET_SPRITES[animView.state] || VPET_SPRITES.idle;
  const activeIdx = animView.idx % currentFrames.length;
  const totalMemories =
    (memory.personalMemories?.length || 0) + (memory.todoNotes?.length || 0);

  // Lift ASTRA above the keyboard & talk bar when keyboard is open so she stays visible
  const maxVisiblePetTop =
    keyboardHeight > 0
      ? Math.max(70, SCREEN_H - keyboardHeight - petPixelSize - 105)
      : SCREEN_H - petPixelSize - 35;
  const effectivePetTop = Math.min(petPos.y, maxVisiblePetTop);

  // Position speech bubble directly above the character
  const bubbleWidth = Math.min(350, SCREEN_W - 20);
  const bubbleLeft = Math.max(
    10,
    Math.min(
      SCREEN_W - bubbleWidth - 10,
      petPos.x + petPixelSize / 2 - bubbleWidth / 2
    )
  );
  const bubbleTop = Math.max(38, effectivePetTop - 135);

  return (
    <View style={styles.screenCanvas}>
      {/* Sleek Dark Cosmic Top Floating Pills (Old Design) */}
      <View style={styles.floatingCornerBar}>
        <TouchableOpacity
          style={styles.cornerPill}
          onPress={() => setContextMenuVisible(true)}
        >
          <Text style={styles.cornerPillText}>
            💜 {config.petName} Menu ▾
          </Text>
        </TouchableOpacity>

        <View style={styles.cornerRightGroup}>
          <TouchableOpacity
            style={styles.cornerPill}
            onPress={() => inputRef.current?.focus()}
          >
            <Text style={styles.cornerPillText}>💬 Talk</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.cornerPill}
            onPress={onOpenFullChat}
          >
            <Text style={styles.cornerPillText}>📜 History</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.cornerPill} onPress={onOpenSettings}>
            <Text style={styles.cornerPillText}>⚙</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* -----------------------------------------------------------------
          ROW 0: SPEECH BUBBLE
         ----------------------------------------------------------------- */}
      {speechVisible ? (
        <View
          style={[
            styles.speechBubble,
            {
              width: bubbleWidth,
              left: bubbleLeft,
              top: bubbleTop,
            },
          ]}
        >
          <View style={styles.bubbleHeaderDock}>
            <Text style={styles.statusBadge} numberOfLines={1}>
              {statusBadgeText || `💜 ${config.petName}`}
            </Text>
            <View style={styles.bubbleBtnPanel}>
              <TouchableOpacity
                style={styles.miniBubbleButton}
                onPress={() => speakAloud(speechText, true)}
              >
                <Text style={styles.miniBubbleButtonText}>🔊 Speak</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.miniBubbleButton}
                onPress={() => {
                  if (speechText) Clipboard.setString(speechText);
                }}
              >
                <Text style={styles.miniBubbleButtonText}>Copy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.miniBubbleButton}
                onPress={onOpenFullChat}
              >
                <Text style={styles.miniBubbleButtonText}>Full Chat</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.miniBubbleButton}
                onPress={() => {
                  Speech.stop();
                  setSpeechVisible(false);
                }}
              >
                <Text style={styles.miniBubbleButtonText}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView
            style={styles.speechScroll}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.speechText}>{speechText}</Text>
          </ScrollView>
        </View>
      ) : null}

      {/* -----------------------------------------------------------------
          ROW 1: CHARACTER SPRITE AREA
         ----------------------------------------------------------------- */}
      <View
        {...panResponder.panHandlers}
        style={[
          styles.petCanvasGrid,
          {
            left: petPos.x,
            top: effectivePetTop,
            width: petPixelSize,
            height: petPixelSize,
          },
        ]}
      >
        {currentFrames.map((frameSource, idx) => (
          <Image
            key={`${animView.state}-${idx}`}
            source={frameSource}
            fadeDuration={0}
            resizeMode="contain"
            style={[
              styles.petImageFrame,
              {
                width: petPixelSize,
                height: petPixelSize,
                opacity: idx === activeIdx ? 1 : 0,
              },
            ]}
          />
        ))}
      </View>

      {/* -----------------------------------------------------------------
          ROW 2 & ROW 3: PERMANENTLY VISIBLE NAME BADGE + KEYBOARD-RESPONSIVE TALK BAR
         ----------------------------------------------------------------- */}
      <View
        style={[
          styles.bottomRowsContainer,
          { bottom: keyboardHeight > 0 ? keyboardHeight + 10 : 14 },
        ]}
      >
        {/* Row 2: _identityBadgeBorder */}
        <TouchableOpacity
          style={styles.identityBadgeBorder}
          onPress={onOpenSettings}
          onLongPress={() => setContextMenuVisible(true)}
          activeOpacity={0.9}
        >
          <Text style={styles.identityBadgeText}>
            💜 {config.petName}  •  {config.enableVoiceTTS ? '🔊 Voice On' : '🔇 Muted'}  •  💭 {totalMemories} Memories
          </Text>
        </TouchableOpacity>

        {/* Row 3: _talkBarBorder (Always visible: Mic | Input | Talk ✨ | Voice Toggle | 💬 | ⚙) */}
        <View style={styles.talkBarBorder}>
          {/* Col 0: _micButton */}
          <TouchableOpacity
            style={[
              styles.talkBarMiniBtn,
              micListening && styles.micBtnListening,
            ]}
            onPress={handleToggleMic}
          >
            <Text
              style={[
                styles.talkBarMiniBtnText,
                micListening && styles.micBtnListeningText,
              ]}
            >
              🎤
            </Text>
          </TouchableOpacity>

          {/* Col 1: _quickInputBox */}
          <TextInput
            ref={inputRef}
            style={styles.quickInputBox}
            placeholder={`Talk to ${config.petName}...`}
            placeholderTextColor="#64748B"
            value={inputText}
            onChangeText={setInputText}
            onSubmitEditing={handleSendQuickQuestion}
            blurOnSubmit={false}
            returnKeyType="send"
            editable={!sending}
          />

          {/* Col 2: _askButton */}
          <TouchableOpacity
            style={[styles.askButton, sending && styles.askButtonDisabled]}
            onPress={handleSendQuickQuestion}
            disabled={sending}
          >
            <Text style={styles.askButtonText}>
              {sending ? 'Wait...' : 'Talk ✨'}
            </Text>
          </TouchableOpacity>

          {/* Col 3: _voiceToggleBtn */}
          <TouchableOpacity
            style={styles.talkBarMiniBtn}
            onPress={handleToggleVoiceTTS}
          >
            <Text style={styles.talkBarMiniBtnText}>
              {config.enableVoiceTTS ? '🔊' : '🔇'}
            </Text>
          </TouchableOpacity>

          {/* Col 4: historyBtn (💬) */}
          <TouchableOpacity
            style={styles.talkBarMiniBtn}
            onPress={onOpenFullChat}
          >
            <Text style={styles.talkBarMiniBtnText}>💬</Text>
          </TouchableOpacity>

          {/* Col 5: settingsBtn (⚙) */}
          <TouchableOpacity
            style={styles.talkBarMiniBtn}
            onPress={onOpenSettings}
          >
            <Text style={styles.talkBarMiniBtnText}>⚙</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* -----------------------------------------------------------------
          RIGHT-CLICK / LONG-PRESS CONTEXT MENU (Exact replica of BuildContextMenu in PersonalVPet.cs lines 2410-2559!)
         ----------------------------------------------------------------- */}
      <Modal
        visible={contextMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setContextMenuVisible(false)}
      >
        <TouchableOpacity
          style={styles.contextBackdrop}
          activeOpacity={1}
          onPress={() => setContextMenuVisible(false)}
        >
          <View style={styles.wpfContextMenu}>
            <TouchableOpacity
              style={styles.wpfMenuItem}
              onPress={() => {
                setContextMenuVisible(false);
                onOpenFullChat();
              }}
            >
              <Text style={styles.wpfMenuItemBold}>
                💬 Open Full Chat & Memories...
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.wpfMenuItem}
              onPress={() => {
                setContextMenuVisible(false);
                handleToggleMic();
              }}
            >
              <Text style={styles.wpfMenuItemText}>
                🎤 Speak to Her with Microphone
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.wpfMenuItem}
              onPress={() => {
                setContextMenuVisible(false);
                onOpenSettings();
              }}
            >
              <Text style={styles.wpfMenuItemText}>
                ⚙ Personalize Name, Voice & AI...
              </Text>
            </TouchableOpacity>

            <View style={styles.wpfSeparator} />
            <Text style={styles.wpfSubheader}>🎯 Companion Activities</Text>
            {ACTIVITIES.map((act) => (
              <TouchableOpacity
                key={act.key}
                style={styles.wpfMenuItem}
                onPress={() => {
                  setContextMenuVisible(false);
                  walkStateRef.current.active = false;
                  playSequence(act.key, act.loop);
                  showSpeech(act.speech, 9, true);
                }}
              >
                <Text style={styles.wpfMenuItemText}>{act.label}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={styles.wpfMenuItem}
              onPress={() => {
                setContextMenuVisible(false);
                startRandomWalk();
                showSpeech('Taking a little walk across your screen~', 7, true);
              }}
            >
              <Text style={styles.wpfMenuItemText}>🐾 Walk Around Screen</Text>
            </TouchableOpacity>

            <View style={styles.wpfSeparator} />
            <Text style={styles.wpfSubheader}>🔍 Companion Size</Text>
            <View style={styles.wpfSizeRow}>
              {[0.55, 0.75, 0.9, 1.05].map((sVal) => (
                <TouchableOpacity
                  key={sVal}
                  style={[
                    styles.wpfSizeChip,
                    Math.abs(config.scale - sVal) < 0.05 &&
                      styles.wpfSizeChipActive,
                  ]}
                  onPress={() => onUpdateConfig({ scale: sVal })}
                >
                  <Text
                    style={[
                      styles.wpfSizeChipText,
                      Math.abs(config.scale - sVal) < 0.05 &&
                        styles.wpfSizeChipTextActive,
                    ]}
                  >
                    {Math.round(sVal * 100)}%
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.wpfSeparator} />
            <TouchableOpacity
              style={styles.wpfMenuItem}
              onPress={() =>
                onUpdateConfig({ enableVoiceTTS: !config.enableVoiceTTS })
              }
            >
              <Text style={styles.wpfMenuItemText}>
                {config.enableVoiceTTS ? '☑' : '☐'} 🔊 Speak Replies Aloud (Voice On)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.wpfMenuItem}
              onPress={() => {
                const nextMove = !config.autoMove;
                onUpdateConfig({ autoMove: nextMove });
                if (nextMove) startRandomWalk();
              }}
            >
              <Text style={styles.wpfMenuItemText}>
                {config.autoMove ? '☑' : '☐'} 🐾 Wander Freely on Desktop
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screenCanvas: {
    flex: 1,
    backgroundColor: '#0e091c',
  },
  floatingCornerBar: {
    position: 'absolute',
    top: 44,
    left: 12,
    right: 12,
    zIndex: 30,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cornerRightGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  cornerPill: {
    backgroundColor: 'rgba(46, 16, 101, 0.88)',
    borderColor: '#A78BFA',
    borderWidth: 1.2,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  cornerPillText: {
    color: '#F5F3FF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  speechBubble: {
    position: 'absolute',
    zIndex: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.99)',
    borderColor: '#7C3AED',
    borderWidth: 2.5,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
    maxHeight: 155,
    shadowColor: '#6D28D9',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.32,
    shadowRadius: 12,
    elevation: 8,
  },
  bubbleHeaderDock: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  statusBadge: {
    flex: 1,
    color: '#6D28D9',
    fontWeight: '700',
    fontSize: 15,
    marginRight: 6,
  },
  bubbleBtnPanel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  miniBubbleButton: {
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  miniBubbleButtonText: {
    color: '#7E22CE',
    fontSize: 11.5,
    fontWeight: '700',
  },
  speechScroll: {
    maxHeight: 100,
  },
  speechText: {
    color: '#0F172A',
    fontSize: 15.5,
    fontWeight: '500',
    lineHeight: 22,
  },
  petCanvasGrid: {
    position: 'absolute',
    zIndex: 20,
  },
  petImageFrame: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  bottomRowsContainer: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 14,
    zIndex: 30,
    alignItems: 'center',
  },
  identityBadgeBorder: {
    backgroundColor: 'rgba(46, 16, 101, 0.94)',
    borderColor: '#C4B5FD',
    borderWidth: 1.5,
    borderRadius: 15,
    paddingHorizontal: 18,
    paddingVertical: 5,
    marginBottom: 6,
  },
  identityBadgeText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13.5,
  },
  talkBarBorder: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.99)',
    borderColor: '#8B5CF6',
    borderWidth: 2.5,
    borderRadius: 24,
    paddingLeft: 8,
    paddingRight: 6,
    paddingVertical: 5,
    shadowColor: '#6D28D9',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 7,
  },
  talkBarMiniBtn: {
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    marginHorizontal: 1.5,
  },
  talkBarMiniBtnText: {
    color: '#7E22CE',
    fontWeight: '700',
    fontSize: 14.5,
  },
  micBtnListening: {
    backgroundColor: '#EF4444',
  },
  micBtnListeningText: {
    color: '#FFFFFF',
  },
  quickInputBox: {
    flex: 1,
    color: '#0F172A',
    fontSize: 15.5,
    fontWeight: '500',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  askButton: {
    backgroundColor: '#7C3AED',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginHorizontal: 2,
  },
  askButtonDisabled: {
    opacity: 0.65,
  },
  askButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14.5,
  },
  hideBarBtn: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 6,
    borderRadius: 8,
    marginLeft: 1.5,
  },
  hideBarBtnText: {
    color: '#64748B',
    fontWeight: '700',
    fontSize: 13,
  },
  contextBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 5, 18, 0.68)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  wpfContextMenu: {
    width: 320,
    backgroundColor: '#1a1133',
    borderColor: '#8B5CF6',
    borderWidth: 2,
    borderRadius: 18,
    paddingVertical: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 10,
  },
  wpfMenuItem: {
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  wpfMenuItemBold: {
    color: '#F5F3FF',
    fontSize: 14,
    fontWeight: '800',
  },
  wpfMenuItemText: {
    color: '#EDE9FE',
    fontSize: 13.5,
    fontWeight: '600',
  },
  wpfSubheader: {
    color: '#C4B5FD',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 4,
  },
  wpfSeparator: {
    height: 1,
    backgroundColor: '#3b276e',
    marginVertical: 6,
  },
  wpfSizeRow: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 4,
    gap: 6,
  },
  wpfSizeChip: {
    flex: 1,
    backgroundColor: '#251848',
    borderColor: '#4C1D95',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 6,
    alignItems: 'center',
  },
  wpfSizeChipActive: {
    backgroundColor: '#7C3AED',
    borderColor: '#DDD6FE',
  },
  wpfSizeChipText: {
    color: '#DDD6FE',
    fontSize: 12,
    fontWeight: '600',
  },
  wpfSizeChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});
