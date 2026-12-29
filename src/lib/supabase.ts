import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://cinngcuzbcmghtbcgqtl.supabase.co'
).trim();

const supabaseAnonKey = (
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'sb_publishable_faJ0T0Y79x8JnjAuaz1k-A_tqQXyZKD'
).trim();

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
