import { createClient } from '@supabase/supabase-js';

const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/['"]/g, '').trim();
const envKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.replace(/['"]/g, '').trim();

const supabaseUrl =
  envUrl && envUrl.startsWith('http')
    ? envUrl
    : 'https://cinngcuzbcmghtbcgqtl.supabase.co';

const supabaseAnonKey =
  envKey && envKey.length > 20
    ? envKey
    : 'sb_publishable_faJ0T0Y79x8JnjAuaz1k-A_tqQXyZKD';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
