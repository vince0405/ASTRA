import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { supabase } from './src/lib/supabase';
import AuthScreen from './src/screens/AuthScreen';
import ConversationListScreen from './src/screens/ConversationListScreen';
import ChatScreen from './src/screens/ChatScreen';
import SettingsScreen from './src/screens/SettingsScreen';

export default function App() {
  const [session, setSession] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [activeScreen, setActiveScreen] = useState('list'); // 'list' | 'chat' | 'settings'
  const [selectedConversation, setSelectedConversation] = useState(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      setSession(currentSession);
      setInitializing(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        setSelectedConversation(null);
        setActiveScreen('list');
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  if (initializing) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar style="light" />
        <ActivityIndicator size="large" color="#6c5ce7" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {!session ? (
        <AuthScreen />
      ) : activeScreen === 'settings' ? (
        <SettingsScreen
          session={session}
          onBack={() => setActiveScreen('list')}
        />
      ) : activeScreen === 'chat' && selectedConversation ? (
        <ChatScreen
          session={session}
          conversation={selectedConversation}
          onBack={() => {
            setSelectedConversation(null);
            setActiveScreen('list');
          }}
        />
      ) : (
        <ConversationListScreen
          session={session}
          onSelectConversation={(conv) => {
            setSelectedConversation(conv);
            setActiveScreen('chat');
          }}
          onOpenSettings={() => setActiveScreen('settings')}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0b0e17',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#0b0e17',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
