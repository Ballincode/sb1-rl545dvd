/*
  # Add Username Field to Profiles Table

  1. New Columns
    - `username` (text, unique, not null) - User's unique username for identification
    
  2. Updates
    - Add username column to profiles table
    - Add unique constraint to ensure usernames are unique
    - Add validation for username format
    
  3. Security
    - Maintain existing RLS policies
    - Ensure proper access control for username field
*/

-- Add username column to profiles table if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'username'
  ) THEN
    -- Add the username column
    ALTER TABLE profiles ADD COLUMN username text;
    
    -- Add unique constraint for username
    ALTER TABLE profiles ADD CONSTRAINT profiles_username_key UNIQUE (username);
    
    -- Add check constraint for valid username format (alphanumeric, underscore, 3-30 chars)
    ALTER TABLE profiles ADD CONSTRAINT profiles_username_check 
      CHECK (username ~ '^[a-zA-Z0-9_]{3,30}$');
      
    -- Add comment for the column
    COMMENT ON COLUMN profiles.username IS 'Unique username for user identification and @mentions';
  END IF;
END $$;

-- Create index for username lookups
CREATE INDEX IF NOT EXISTS profiles_username_idx ON profiles(username);

-- Update existing profiles to have a default username based on their ID
-- This is a temporary measure for existing users
UPDATE profiles
SET username = 'user_' || SUBSTRING(id::text, 1, 8)
WHERE username IS NULL;

-- Make username required for new profiles
ALTER TABLE profiles ALTER COLUMN username SET NOT NULL;