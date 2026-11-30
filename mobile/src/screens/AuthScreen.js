import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { supabase } from '../lib/supabase';
import { VPET_SPRITES } from '../lib/vpetSprites';

export default function AuthScreen({ onBack }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [frameIdx, setFrameIdx] = useState(0);

  useEffect(() => {
    const frames = VPET_SPRITES.idle;
    const timer = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % frames.length);
    }, 125);
    return () => clearInterval(timer);
  }, []);

  async function handleSubmit() {
    setErrorMessage('');
    setStatusMessage('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Please enter both email and password.');
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
        });
        if (error) throw error;
        setStatusMessage(
          'Account created! Check your email if confirmation is enabled, or sign in.'
        );
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) throw error;
      }
    } catch (err) {
      setErrorMessage(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  const idleFrames = VPET_SPRITES.idle;
  const activeIdx = frameIdx % idleFrames.length;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {onBack ? (
          <TouchableOpacity style={styles.backPill} onPress={onBack}>
            <Text style={styles.backPillText}>← Back to Hovering ASTRA</Text>
          </TouchableOpacity>
        ) : null}

        <View style={styles.speechBubble}>
          <Text style={styles.bubbleBadge}>💜 ASTRA</Text>
          <Text style={styles.speechText}>
            Hi Ghost! Sign in below so we can sync our desktop chats and live
            Gemini replies right to your phone~ ✨
          </Text>
        </View>

        <View style={styles.characterBox}>
          {idleFrames.map((src, idx) => (
            <Image
              key={`auth-idle-${idx}`}
              source={src}
              fadeDuration={0}
              resizeMode="contain"
              style={[
                styles.characterImage,
                { opacity: idx === activeIdx ? 1 : 0 },
              ]}
            />
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>💜 ASTRA Cloud Sync</Text>
          <Text style={styles.subtitle}>
            Personal AI Companion • Desktop & Android Sync
          </Text>

          {errorMessage ? (
            <Text style={styles.errorText}>{errorMessage}</Text>
          ) : null}
          {statusMessage ? (
            <Text style={styles.statusText}>{statusMessage}</Text>
          ) : null}

          <TextInput
            style={styles.input}
            placeholder="Email address"
            placeholderTextColor="#7c859e"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />

          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#7c859e"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.primaryButtonText}>
                {isSignUp ? 'Create Account ✨' : 'Sign In & Sync ✨'}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.switchButton}
            onPress={() => {
              setIsSignUp(!isSignUp);
              setErrorMessage('');
              setStatusMessage('');
            }}
          >
            <Text style={styles.switchButtonText}>
              {isSignUp
                ? 'Already have an account? Sign In'
                : 'Need an account? Sign Up'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0e091c',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 36,
  },
  backPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#2E1065',
    borderColor: '#A78BFA',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 10,
  },
  backPillText: {
    color: '#F5F3FF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  speechBubble: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderColor: '#7C3AED',
    borderWidth: 2.5,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 4,
  },
  bubbleBadge: {
    color: '#6D28D9',
    fontWeight: '800',
    fontSize: 13.5,
    marginBottom: 2,
  },
  speechText: {
    color: '#0F172A',
    fontSize: 14.5,
    fontWeight: '500',
    lineHeight: 20,
  },
  characterBox: {
    width: 180,
    height: 180,
    marginVertical: 2,
    position: 'relative',
  },
  characterImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 180,
    height: 180,
  },
  card: {
    width: '100%',
    backgroundColor: '#1d1438',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1.5,
    borderColor: '#5B21B6',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#F5F3FF',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12.5,
    color: '#C4B5FD',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  input: {
    backgroundColor: '#120b24',
    color: '#F5F3FF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#4C1D95',
    fontSize: 15,
  },
  primaryButton: {
    backgroundColor: '#7C3AED',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 15.5,
  },
  switchButton: {
    marginTop: 14,
    alignItems: 'center',
  },
  switchButtonText: {
    color: '#DDD6FE',
    fontSize: 13.5,
    fontWeight: '600',
  },
  errorText: {
    color: '#ff7675',
    fontSize: 13,
    marginBottom: 10,
    textAlign: 'center',
  },
  statusText: {
    color: '#55efc4',
    fontSize: 13,
    marginBottom: 10,
    textAlign: 'center',
  },
});
