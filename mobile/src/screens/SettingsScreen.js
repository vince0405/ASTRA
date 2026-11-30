import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  getBridgeUrl,
  setBridgeUrl,
  SUPABASE_URL,
  supabase,
} from '../lib/supabase';

export default function SettingsScreen({ session, onBack }) {
  const [bridgeUrlInput, setBridgeUrlInput] = useState('');
  const [healthStatus, setHealthStatus] = useState('');

  useEffect(() => {
    getBridgeUrl().then(setBridgeUrlInput);
  }, []);

  async function handleSaveBridgeUrl() {
    const saved = await setBridgeUrl(bridgeUrlInput);
    setBridgeUrlInput(saved);
    setHealthStatus(`Saved Bridge URL: ${saved}`);
  }

  async function handleTestBridge() {
    setHealthStatus('Pinging Bridge API /health...');
    try {
      const saved = await setBridgeUrl(bridgeUrlInput);
      const res = await fetch(`${saved}/health`);
      const data = await res.json();
      setHealthStatus(
        `Connected (${res.status}): ${data.service} @ ${data.timestamp}`
      );
    } catch (err) {
      setHealthStatus(`Bridge unreachable: ${err.message}`);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Signed-in User</Text>
        <Text style={styles.value}>{session.user.email}</Text>
        <Text style={styles.subValue}>ID: {session.user.id}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Supabase Project</Text>
        <Text style={styles.value}>{SUPABASE_URL}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Bridge API URL</Text>
        <TextInput
          style={styles.input}
          value={bridgeUrlInput}
          onChangeText={setBridgeUrlInput}
          autoCapitalize="none"
          placeholder="http://10.0.2.2:4000"
          placeholderTextColor="#7c859e"
        />
        <View style={styles.row}>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleSaveBridgeUrl}
          >
            <Text style={styles.buttonText}>Save URL</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={handleTestBridge}
          >
            <Text style={styles.buttonText}>Test /health</Text>
          </TouchableOpacity>
        </View>
        {healthStatus ? (
          <Text style={styles.statusText}>{healthStatus}</Text>
        ) : null}
      </View>

      <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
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
    color: '#f4f7ff',
    fontSize: 18,
    fontWeight: '700',
  },
  section: {
    backgroundColor: '#151a28',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#252e47',
  },
  label: {
    color: '#8f9bb8',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  value: {
    color: '#f4f7ff',
    fontSize: 15,
    fontWeight: '600',
  },
  subValue: {
    color: '#7c859e',
    fontSize: 12,
    marginTop: 4,
  },
  input: {
    backgroundColor: '#0e121d',
    color: '#f4f7ff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#27314d',
    marginTop: 4,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  primaryButton: {
    backgroundColor: '#6c5ce7',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  secondaryButton: {
    backgroundColor: '#283350',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  buttonText: {
    color: '#ffffff',
    fontWeight: '600',
  },
  statusText: {
    color: '#55efc4',
    fontSize: 12,
    marginTop: 10,
  },
  signOutButton: {
    backgroundColor: '#3a2029',
    marginHorizontal: 16,
    marginTop: 24,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  signOutText: {
    color: '#ff7675',
    fontWeight: '700',
    fontSize: 15,
  },
});
