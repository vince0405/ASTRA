import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  'https://gxdmsepbyidaakrmrhrw.supabase.co';

export const SUPABASE_PUBLIC_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  'sb_publishable_Si7lcw6-ktLecI2mjEuRnw_v3afZyda';

export const DEFAULT_BRIDGE_URL =
  process.env.EXPO_PUBLIC_BRIDGE_URL || 'https://astra-iota-hazel.vercel.app';

const BRIDGE_URL_STORAGE_KEY = 'astra_bridge_url';

export async function getBridgeUrl() {
  const saved = await AsyncStorage.getItem(BRIDGE_URL_STORAGE_KEY);
  return (saved && saved.trim()) || DEFAULT_BRIDGE_URL;
}

export async function setBridgeUrl(url) {
  const cleaned = (url || '').trim().replace(/\/+$/, '');
  await AsyncStorage.setItem(BRIDGE_URL_STORAGE_KEY, cleaned || DEFAULT_BRIDGE_URL);
  return cleaned || DEFAULT_BRIDGE_URL;
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
