import { createClient } from '@supabase/supabase-js';

export function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const anonKey =
    process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      'Missing SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY/SUPABASE_ANON_KEY in environment'
    );
  }

  return { url, anonKey };
}

export function createUserSupabaseClient(accessToken) {
  const { url, anonKey } = getSupabaseConfig();
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

export async function verifyBearerToken(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    const err = new Error('Missing or invalid Authorization Bearer header');
    err.statusCode = 401;
    throw err;
  }

  const accessToken = authHeader.slice('Bearer '.length).trim();
  if (!accessToken) {
    const err = new Error('Empty Bearer token');
    err.statusCode = 401;
    throw err;
  }

  const supabase = createUserSupabaseClient(accessToken);
  const { data, error } = await supabase.auth.getUser(accessToken);

  if (error || !data?.user) {
    const err = new Error(error?.message || 'Invalid or expired Supabase JWT');
    err.statusCode = 401;
    throw err;
  }

  return {
    user: data.user,
    accessToken,
    supabase,
  };
}
