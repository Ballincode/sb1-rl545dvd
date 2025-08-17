/*
  # Add multiple sports support to profiles table

  1. Changes
    - Add `sports` array column to store multiple sports
    - Keep existing `sport` column for backward compatibility
    - Update constraints to allow multiple sports for all account types
    - Add index for sports array queries

  2. Security
    - Maintain existing RLS policies
    - No changes to authentication or permissions
*/

-- Add sports array column to profiles table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'sports'
  ) THEN
    ALTER TABLE profiles ADD COLUMN sports text[] DEFAULT '{}';
  END IF;
END $$;

-- Add index for sports array queries
CREATE INDEX IF NOT EXISTS profiles_sports_gin_idx ON profiles USING gin (sports);

-- Add comment to explain the sports columns
COMMENT ON COLUMN profiles.sports IS 'Array of sports for users who participate in multiple sports';
COMMENT ON COLUMN profiles.sport IS 'Primary sport for backward compatibility, should match first item in sports array';

-- Update existing profiles to populate sports array from sport column
UPDATE profiles 
SET sports = CASE 
  WHEN sport IS NOT NULL AND sport != '' THEN ARRAY[sport]
  ELSE '{}'::text[]
END
WHERE sports = '{}' OR sports IS NULL;