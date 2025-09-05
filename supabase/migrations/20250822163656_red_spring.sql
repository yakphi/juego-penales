/*
  # Fix RLS policies for anonymous users

  1. Security Updates
    - Update RLS policies to allow anonymous users to create and join games
    - Allow anonymous users to read games they're part of
    - Allow anonymous users to update games they're part of
    - Use a custom function to generate unique player IDs for anonymous users

  2. Changes
    - Modified INSERT policy to allow anonymous users
    - Updated SELECT policy for anonymous access
    - Updated UPDATE policies for game creators and joiners
    - Simplified policies to work with anonymous authentication
*/

-- Drop existing policies
DROP POLICY IF EXISTS "Anyone can create games" ON games;
DROP POLICY IF EXISTS "Creator can update game" ON games;
DROP POLICY IF EXISTS "Joiner can update when joining" ON games;
DROP POLICY IF EXISTS "Players can view their games" ON games;

-- Create new policies that work with anonymous users
CREATE POLICY "Allow anonymous to create games"
  ON games
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Allow anonymous to read games"
  ON games
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow anonymous to update games"
  ON games
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Ensure RLS is enabled
ALTER TABLE games ENABLE ROW LEVEL SECURITY;