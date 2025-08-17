/*
  # Add coaching qualifications table

  1. New Tables
    - `coaching_qualifications`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to profiles)
      - `name` (text, qualification name)
      - `qualification_number` (text, optional qualification number)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

  2. Security
    - Enable RLS on `coaching_qualifications` table
    - Add policies for users to manage their own qualifications
    - Add policies for public viewing of qualifications

  3. Indexes
    - Add index on user_id for performance
*/

CREATE TABLE IF NOT EXISTS coaching_qualifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  qualification_number text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE coaching_qualifications ENABLE ROW LEVEL SECURITY;

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_coaching_qualifications_user_id ON coaching_qualifications(user_id);

-- RLS Policies
CREATE POLICY "Users can view all coaching qualifications"
  ON coaching_qualifications
  FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Users can manage their own coaching qualifications"
  ON coaching_qualifications
  FOR ALL
  TO public
  USING (user_id = uid())
  WITH CHECK (user_id = uid());

-- Add trigger for updated_at
CREATE OR REPLACE FUNCTION update_coaching_qualifications_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_coaching_qualifications_updated_at
  BEFORE UPDATE ON coaching_qualifications
  FOR EACH ROW
  EXECUTE FUNCTION update_coaching_qualifications_updated_at();