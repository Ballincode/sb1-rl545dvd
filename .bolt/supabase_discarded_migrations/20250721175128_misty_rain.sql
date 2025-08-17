/*
  # Add sports column to posts table

  1. Changes
    - Add `sports` column to `posts` table as a text array to store multiple sports tags
    - Set default value to empty array
    - Add index for better query performance on sports filtering

  2. Security
    - No changes to RLS policies needed as sports is just additional post metadata
*/

-- Add sports column to posts table
ALTER TABLE posts ADD COLUMN IF NOT EXISTS sports text[] DEFAULT '{}';

-- Add index for sports column to improve query performance
CREATE INDEX IF NOT EXISTS posts_sports_idx ON posts USING GIN (sports);

-- Add comment to document the column
COMMENT ON COLUMN posts.sports IS 'Array of sports tags associated with the post for categorization and filtering';