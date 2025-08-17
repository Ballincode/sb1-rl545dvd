/*
  # Limit users to single sport selection

  1. Changes
    - Remove sports array column from profiles table
    - Keep only the single sport column
    - Remove sports-related indexes and functions
    - Update posts table to use single sport
    - Clean up any sports array references

  2. Security
    - Maintain existing RLS policies
    - Keep all existing constraints
*/

-- Remove sports array column from profiles
ALTER TABLE profiles DROP COLUMN IF EXISTS sports;

-- Remove sports array column from posts
ALTER TABLE posts DROP COLUMN IF EXISTS sports;

-- Drop sports-related indexes if they exist
DROP INDEX IF EXISTS profiles_sports_gin_idx;
DROP INDEX IF EXISTS posts_sports_idx;

-- Drop sports-related functions if they exist
DROP FUNCTION IF EXISTS search_profiles_by_sports(text, integer, integer);
DROP FUNCTION IF EXISTS get_posts_by_sports(text[], integer, integer);
DROP FUNCTION IF EXISTS sync_sport_fields();

-- Drop any triggers related to sports arrays
DROP TRIGGER IF EXISTS sync_sport_fields_trigger ON profiles;

-- Ensure sport column has proper constraints
ALTER TABLE profiles 
ALTER COLUMN sport SET NOT NULL,
ALTER COLUMN sport SET DEFAULT '';

-- Add comment to clarify single sport usage
COMMENT ON COLUMN profiles.sport IS 'Primary sport for the user - single sport selection only';