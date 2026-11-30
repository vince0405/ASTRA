import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { supabase } from '../lib/supabase';
import { generateUuid } from '../lib/uuid';

export default function ConversationListScreen({
  session,
  onSelectConversation,
  onOpenSettings,
}) {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadConversations = useCallback(async () => {
    const { data, error } = await supabase
      .from('conversations')
      .select('id, user_id, title, created_at, updated_at, deleted_at')
      .is('deleted_at', null)
      .order('updated_at', { ascending: false });

    if (!error && data) {
      setConversations(data);
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    loadConversations();

    const channel = supabase
      .channel('conversations-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversations' },
        () => {
          loadConversations();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadConversations]);

  async function handleCreateConversation() {
    const newConv = {
      id: generateUuid(),
      user_id: session.user.id,
      title: 'New Chat with ASTRA',
    };

    const { data, error } = await supabase
      .from('conversations')
      .upsert(newConv, { onConflict: 'id' })
      .select('*')
      .single();

    const target = data || newConv;
    if (!error) {
      onSelectConversation(target);
    }
  }

  async function handleSoftDelete(conversationId) {
    const nowIso = new Date().toISOString();
    setConversations((prev) => prev.filter((c) => c.id !== conversationId));
    await supabase
      .from('conversations')
      .update({ deleted_at: nowIso })
      .eq('id', conversationId);
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>ASTRA Chats ✨</Text>
          <Text style={styles.headerSubtitle}>{session.user.email}</Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.newButton}
            onPress={handleCreateConversation}
          >
            <Text style={styles.newButtonText}>+ New</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.settingsButton}
            onPress={onOpenSettings}
          >
            <Text style={styles.settingsButtonText}>⚙</Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#6c5ce7" />
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadConversations();
              }}
              tintColor="#a29bfe"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No conversations yet</Text>
              <Text style={styles.emptyText}>
                Tap "+ New" to start chatting with ASTRA, or sync your desktop
                chat history.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.itemCard}
              onPress={() => onSelectConversation(item)}
              onLongPress={() => handleSoftDelete(item.id)}
            >
              <View style={styles.itemMain}>
                <Text style={styles.itemTitle} numberOfLines={1}>
                  {item.title || 'Untitled Conversation'}
                </Text>
                <Text style={styles.itemTime}>
                  Updated {new Date(item.updated_at).toLocaleString()} • Long
                  press to delete
                </Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0b0e17',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 48,
    paddingBottom: 16,
    backgroundColor: '#151a28',
    borderBottomWidth: 1,
    borderBottomColor: '#252e47',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#f4f7ff',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#8f9bb8',
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  newButton: {
    backgroundColor: '#6c5ce7',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  newButtonText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 14,
  },
  settingsButton: {
    backgroundColor: '#20273b',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  settingsButtonText: {
    color: '#f4f7ff',
    fontSize: 16,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyBox: {
    padding: 36,
    alignItems: 'center',
  },
  emptyTitle: {
    color: '#f4f7ff',
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptyText: {
    color: '#8f9bb8',
    fontSize: 14,
    textAlign: 'center',
  },
  itemCard: {
    backgroundColor: '#151a28',
    marginHorizontal: 14,
    marginTop: 12,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#232c44',
  },
  itemMain: {
    flex: 1,
  },
  itemTitle: {
    color: '#f4f7ff',
    fontSize: 16,
    fontWeight: '600',
  },
  itemTime: {
    color: '#7c859e',
    fontSize: 12,
    marginTop: 6,
  },
});
