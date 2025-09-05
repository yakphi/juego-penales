/*
  # Crear tablas para multijugador

  1. Nuevas Tablas
    - `games`
      - `id` (uuid, primary key)
      - `game_code` (text, unique, 6 caracteres)
      - `creator_id` (text)
      - `joiner_id` (text, nullable)
      - `status` (text: 'waiting', 'playing', 'finished')
      - `current_round` (integer)
      - `current_turn` (integer)
      - `creator_score` (integer)
      - `joiner_score` (integer)
      - `game_phase` (text)
      - `creator_choice` (integer, nullable)
      - `joiner_choice` (integer, nullable)
      - `time_left` (integer)
      - `last_result` (text, nullable)
      - `winner` (text, nullable)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

  2. Seguridad
    - Enable RLS en `games` table
    - Add policies para que los jugadores puedan ver y actualizar sus partidos
*/

CREATE TABLE IF NOT EXISTS games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_code text UNIQUE NOT NULL,
  creator_id text NOT NULL,
  joiner_id text,
  status text NOT NULL DEFAULT 'waiting',
  current_round integer NOT NULL DEFAULT 1,
  current_turn integer NOT NULL DEFAULT 0,
  creator_score integer NOT NULL DEFAULT 0,
  joiner_score integer NOT NULL DEFAULT 0,
  game_phase text NOT NULL DEFAULT 'waiting',
  creator_choice integer,
  joiner_choice integer,
  time_left integer NOT NULL DEFAULT 10,
  last_result text,
  winner text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE games ENABLE ROW LEVEL SECURITY;

-- Policy para que los jugadores puedan ver sus partidos
CREATE POLICY "Players can view their games"
  ON games
  FOR SELECT
  USING (creator_id = auth.uid()::text OR joiner_id = auth.uid()::text);

-- Policy para que el creador pueda actualizar el partido
CREATE POLICY "Creator can update game"
  ON games
  FOR UPDATE
  USING (creator_id = auth.uid()::text);

-- Policy para que el joiner pueda actualizar cuando se une
CREATE POLICY "Joiner can update when joining"
  ON games
  FOR UPDATE
  USING (joiner_id IS NULL OR joiner_id = auth.uid()::text);

-- Policy para crear partidos
CREATE POLICY "Anyone can create games"
  ON games
  FOR INSERT
  WITH CHECK (creator_id = auth.uid()::text);

-- Función para generar códigos únicos de 6 caracteres
CREATE OR REPLACE FUNCTION generate_game_code()
RETURNS text AS $$
DECLARE
  chars text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  result text := '';
  i integer;
BEGIN
  FOR i IN 1..6 LOOP
    result := result || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
  END LOOP;
  RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Trigger para generar código automáticamente
CREATE OR REPLACE FUNCTION set_game_code()
RETURNS trigger AS $$
BEGIN
  IF NEW.game_code IS NULL OR NEW.game_code = '' THEN
    NEW.game_code := generate_game_code();
    -- Asegurar que el código sea único
    WHILE EXISTS (SELECT 1 FROM games WHERE game_code = NEW.game_code) LOOP
      NEW.game_code := generate_game_code();
    END LOOP;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_set_game_code
  BEFORE INSERT OR UPDATE ON games
  FOR EACH ROW
  EXECUTE FUNCTION set_game_code();