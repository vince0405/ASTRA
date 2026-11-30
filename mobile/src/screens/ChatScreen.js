import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { getBridgeUrl, supabase } from '../lib/supabase';
import { generateUuid } from '../lib/uuid';

export default function ChatScreen({ session, conversation, onBack }) {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  const loadMessages = useCallback(async () => {
    const { data, error } = await supabase
      .from('messages')
      .select('id, conversation_id, role, content, created_at, updated_at, deleted_at')
      .eq('conversation_id', conversation.id)
      .is('deleted_at', null)
      .order('created_at', { ascending: true });

    if (!error && data) {
      setMessages(data);
    }
    setLoading(false);
  }, [conversation.id]);

  useEffect(() => {
    loadMessages();

    const channel = supabase
      .channel(`messages-${conversation.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversation.id}`,
        },
        () => {
          loadMessages();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversation.id, loadMessages]);

  async function handleSend() {
    const content = inputText.trim();
    if (!content || sending) return;

    setInputText('');
    setSending(true);
    setErrorBanner('');

    const userMsgId = generateUuid();
    const assistantMsgId = generateUuid();
    const optimisticUserMsg = {
      id: userMsgId,
      conversation_id: conversation.id,
      role: 'user',
      content,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticUserMsg]);

    try {
      const bridgeUrl = await getBridgeUrl();
      const response = await fetch(`${bridgeUrl}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          conversation_id: conversation.id,
          message_id: userMsgId,
          assistant_message_id: assistantMsgId,
          content,
          title:
            conversation.title === 'New Chat with ASTRA'
              ? content.slice(0, 60)
              : conversation.title,
        }),
      });

      if (!response.ok) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(errPayload.message || `Bridge error ${response.status}`);
      }

      const result = await response.json();
      if (result?.assistant_message) {
        setMessages((prev) => {
          const exists = prev.some((m) => m.id === result.assistant_message.id);
          return exists ? prev : [...prev, result.assistant_message];
        });
      }
    } catch (bridgeErr) {
      // Direct Supabase upsert fallback so user message is never lost even if Bridge API is offline
      await supabase
        .from('messages')
        .upsert(
          {
            id: userMsgId,
            conversation_id: conversation.id,
            role: 'user',
            content,
          },
          { onConflict: 'id' }
        );
      setErrorBanner(
        `Saved to Supabase; Bridge API unreachable (${bridgeErr.message}).`
      );
    } finally {
      setSending(false);
    }
  }

  async function handleSoftDeleteMessage(messageId) {
    const nowIso = new Date().toISOString();
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    await supabase
      .from('messages')
      .update({ deleted_at: nowIso })
      .eq('id', messageId);
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <Text style={styles.backButtonText}>← Chats</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {conversation.title || 'Chat with ASTRA'}
        </Text>
      </View>

      {errorBanner ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{errorBanner}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#6c5ce7" />
        </View>
      ) : (
        <FlatList
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const isUser = item.role === 'user';
            return (
              <TouchableOpacity
                activeOpacity={0.85}
                onLongPress={() => handleSoftDeleteMessage(item.id)}
                style={[
                  styles.bubble,
                  isUser ? styles.userBubble : styles.assistantBubble,
                ]}
              >
                <Text style={styles.roleLabel}>
                  {isUser ? 'Ghost' : 'ASTRA ✨'}
                </Text>
                <Text style={styles.messageText}>{item.content}</Text>
              </TouchableOpacity>
            );
          }}
        />
      )}

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Message ASTRA..."
          placeholderTextColor="#7c859e"
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={handleSend}
        />
        <TouchableOpacity
          style={styles.sendButton}
          onPress={handleSend}
          disabled={sending}
        >
          <Text style={styles.sendButtonText}>{sending ? '...' : 'Send'}</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0b0e17',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 14,
    backgroundColor: '#151a28',
    borderBottomWidth: 1,
    borderBottomColor: '#252e47',
  },
  backButton: {
    paddingVertical: 6,
    paddingRight: 14,
  },
  backButtonText: {
    color: '#a29bfe',
    fontSize: 15,
    fontWeight: '600',
  },
  headerTitle: {
    flex: 1,
    color: '#f4f7ff',
    fontSize: 17,
    fontWeight: '700',
  },
  errorBanner: {
    backgroundColor: '#3a2029',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  errorBannerText: {
    color: '#ff9aa2',
    fontSize: 12,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 14,
  },
  bubble: {
    maxWidth: '82%',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: '#6c5ce7',
  },
  assistantBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#192033',
    borderWidth: 1,
    borderColor: '#293452',
  },
  roleLabel: {
    fontSize: 11,
    color: '#cbd5f0',
    marginBottom: 4,
    fontWeight: '600',
  },
  messageText: {
    color: '#ffffff',
    fontSize: 15,
    lineHeight: 21,
  },
  inputRow: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#151a28',
    borderTopWidth: 1,
    borderTopColor: '#252e47',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    backgroundColor: '#0e121d',
    color: '#f4f7ff',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#27314d',
    marginRight: 10,
  },
  sendButton: {
    backgroundColor: '#6c5ce7',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
  },
  sendButtonText: {
    color: '#ffffff',
    fontWeight: '700',
  },
});
