import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Tipos para TypeScript
export interface Game {
  id: string;
  game_code: string;
  creator_id: string;
  joiner_id: string | null;
  status: 'waiting' | 'playing' | 'finished';
  current_round: number;
  current_turn: number;
  creator_score: number;
  joiner_score: number;
  game_phase: 'waiting' | 'selecting' | 'revealing' | 'finished';
  creator_choice: number | null;
  joiner_choice: number | null;
  time_left: number;
  last_result: 'goal' | 'save' | null;
  winner: string | null;
  created_at: string;
  updated_at: string;
}