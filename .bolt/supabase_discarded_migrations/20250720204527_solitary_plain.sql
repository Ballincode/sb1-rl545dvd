/*
  # Create custom stats table for athlete performance statistics

  1. New Tables
    - `custom_stats`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to profiles)
      - `name` (text, stat name/title)
      - `url` (text, link to external stats)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

  2. Security
    - Enable RLS on `custom_stats` table
    - Add policies for users to manage their own stats
*/

CREATE TABLE IF NOT EXISTS custom_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) > 0 AND length(name) <= 100),
  url text NOT NULL CHECK (length(trim(url)) > 0 AND length(url) <= 500),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE custom_stats ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can view their own custom stats"
  ON custom_stats
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own custom stats"
  ON custom_stats
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own custom stats"
  ON custom_stats
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own custom stats"
  ON custom_stats
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Indexes
CREATE INDEX custom_stats_user_id_idx ON custom_stats(user_id);
CREATE INDEX custom_stats_created_at_idx ON custom_stats(created_at DESC);

-- Trigger for updated_at
CREATE TRIGGER update_custom_stats_updated_at
  BEFORE UPDATE ON custom_stats
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();