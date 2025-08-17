/*
  # Add experiences table for user professional experience

  1. New Tables
    - `experiences`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to profiles)
      - `organization` (text, organization/team name)
      - `role` (text, role/position)
      - `sport` (text, sport for this experience)
      - `time_from` (text, start date in MM/DD/YYYY format)
      - `time_to` (text, end date in MM/DD/YYYY format or "Present")
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

  2. Security
    - Enable RLS on `experiences` table
    - Add policies for users to manage their own experiences
*/

CREATE TABLE IF NOT EXISTS experiences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  organization text NOT NULL CHECK (length(trim(organization)) > 0 AND length(organization) <= 100),
  role text NOT NULL CHECK (length(trim(role)) > 0 AND length(role) <= 100),
  sport text NOT NULL CHECK (length(trim(sport)) > 0 AND length(sport) <= 50),
  time_from text NOT NULL CHECK (length(trim(time_from)) > 0 AND length(time_from) <= 20),
  time_to text NOT NULL CHECK (length(trim(time_to)) > 0 AND length(time_to) <= 20),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE experiences ENABLE ROW LEVEL SECURITY;

-- Policies for experiences
CREATE POLICY "Users can view their own experiences"
  ON experiences
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own experiences"
  ON experiences
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own experiences"
  ON experiences
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own experiences"
  ON experiences
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Indexes for better performance
CREATE INDEX experiences_user_id_idx ON experiences(user_id);
CREATE INDEX experiences_created_at_idx ON experiences(created_at DESC);

-- Trigger for updated_at
CREATE TRIGGER update_experiences_updated_at
  BEFORE UPDATE ON experiences
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();