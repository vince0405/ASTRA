import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

// Exact replica of ChatHistoryWindow in PersonalVPet.cs (lines 3278-3530)
export default function ChatScreen({
  config,
  memory,
  messages,
  sending,
  onSendMessage,
  onClearChat,
  onOpenSettings,
  onBack,
}) {
  const [inputText, setInputText] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const listRef = useRef(null);

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates?.height || 0);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const totalMemories =
    (memory.personalMemories?.length || 0) + (memory.todoNotes?.length || 0);

  function handleSend() {
    const text = inputText.trim();
    if (!text || sending) return;
    setInputText('');
    onSendMessage(text);
  }

  return (
    <View
      style={[
        styles.windowRoot,
        { paddingBottom: keyboardHeight > 0 ? keyboardHeight : 0 },
      ]}
    >
      {/* Top Violet Header (Color.FromRgb(124, 58, 237)) */}
      <View style={styles.headerBorder}>
        <View style={styles.titleStack}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            💜 {config.petName} — Personal AI Companion
          </Text>
          <Text style={styles.subHeader} numberOfLines={1}>
            Companion to {config.ownerName}  •  {totalMemories} Saved Memories  •  {config.enableVoiceTTS ? 'Voice Active' : 'Voice Muted'}
          </Text>
        </View>

        <View style={styles.topBtnPanel}>
          <TouchableOpacity style={styles.headerBtn} onPress={onClearChat}>
            <Text style={styles.headerBtnText}>Clear Chat</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerBtn} onPress={onOpenSettings}>
            <Text style={styles.headerBtnText}>⚙ Voice & Name</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerCloseBtn} onPress={onBack}>
            <Text style={styles.headerBtnText}>✕</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Messages ScrollViewer (#FAF5FF soft lavender background) */}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item, idx) => item.id || `msg-${idx}`}
        contentContainerStyle={styles.messagesPanel}
        onContentSizeChange={() =>
          listRef.current?.scrollToEnd({ animated: true })
        }
        renderItem={({ item }) => {
          const isUser = item.role === 'user' || item.Role === 'user';
          const text = item.content ?? item.Text ?? '';
          return (
            <View
              style={[
                styles.bubble,
                isUser ? styles.userBubble : styles.assistantBubble,
              ]}
            >
              <Text
                style={[
                  styles.bubbleText,
                  isUser ? styles.userBubbleText : styles.assistantBubbleText,
                ]}
              >
                {text}
              </Text>
            </View>
          );
        }}
      />

      {/* Bottom Input Bar (White background, #D8B4FE top border, [🎤] [InputBox] [Send ✨]) */}
      <View style={styles.bottomBorder}>
        <TouchableOpacity style={styles.micBtn}>
          <Text style={styles.micBtnText}>🎤</Text>
        </TouchableOpacity>

        <TextInput
          style={styles.inputBox}
          placeholder={`Message ${config.petName}...`}
          placeholderTextColor="#94A3B8"
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={handleSend}
          editable={!sending}
        />

        <TouchableOpacity
          style={[styles.sendBtn, sending && styles.sendBtnDisabled]}
          onPress={handleSend}
          disabled={sending}
        >
          <Text style={styles.sendBtnText}>
            {sending ? 'Wait...' : 'Send ✨'}
          </Text>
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
  headerBorder: {
    backgroundColor: '#151a28',
    borderBottomColor: '#252e47',
    borderBottomWidth: 1,
    paddingTop: 46,
    paddingBottom: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleStack: {
    flex: 1,
    marginRight: 8,
  },
  headerTitle: {
    color: '#F4F7FF',
    fontWeight: '700',
    fontSize: 15.5,
  },
  subHeader: {
    color: '#A29BFE',
    fontSize: 11.5,
    marginTop: 2,
  },
  topBtnPanel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  headerBtn: {
    backgroundColor: '#232c44',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
  },
  headerCloseBtn: {
    backgroundColor: '#6C5CE7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  headerBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  messagesPanel: {
    padding: 14,
  },
  bubble: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginVertical: 5,
    maxWidth: '84%',
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: '#6C5CE7',
  },
  assistantBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#192033',
    borderColor: '#293452',
    borderWidth: 1,
  },
  bubbleText: {
    fontSize: 14.5,
    lineHeight: 20,
  },
  userBubbleText: {
    color: '#FFFFFF',
  },
  assistantBubbleText: {
    color: '#F4F7FF',
  },
  bottomBorder: {
    backgroundColor: '#151a28',
    borderTopColor: '#252e47',
    borderTopWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  micBtn: {
    backgroundColor: '#232c44',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    marginRight: 8,
  },
  micBtnText: {
    color: '#A29BFE',
    fontWeight: '700',
    fontSize: 15,
  },
  inputBox: {
    flex: 1,
    fontSize: 14.5,
    color: '#F4F7FF',
    backgroundColor: '#0e121d',
    borderColor: '#27314d',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  sendBtn: {
    backgroundColor: '#6C5CE7',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    marginLeft: 8,
  },
  sendBtnDisabled: {
    opacity: 0.65,
  },
  sendBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
