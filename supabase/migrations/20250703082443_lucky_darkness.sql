/*
  # Add Connections System for User Following/Followers

  1. New Tables
    - `connections`
      - `id` (uuid, primary key)
      - `follower_id` (uuid, references profiles.id)
      - `following_id` (uuid, references profiles.id)
      - `created_at` (timestamp)
      - Unique constraint on (follower_id, following_id)
      - Check constraint to prevent self-following

  2. Profile Updates
    - Add `followers_count` and `following_count` columns to profiles
    - Cached counts for performance

  3. Database Functions
    - `get_connection_status` - Check relationship between two users
    - `get_mutual_connections` - Find shared connections
    - `get_suggested_connections` - Suggest new connections
    - `update_connection_counts` - Maintain cached counts

  4. Security
    - Enable RLS on connections table
    - Users can follow/unfollow others
    - All connections are publicly viewable

  5. Performance
    - Indexes on key columns
    - Triggers to update cached counts
    - Optimized queries for suggestions
*/

-- Create connections table
CREATE TABLE IF NOT EXISTS connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  following_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(follower_id, following_id),
  CHECK (follower_id != following_id) -- Users cannot follow themselves
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS connections_follower_id_idx ON connections(follower_id);
CREATE INDEX IF NOT EXISTS connections_following_id_idx ON connections(following_id);
CREATE INDEX IF NOT EXISTS connections_created_at_idx ON connections(created_at DESC);
CREATE INDEX IF NOT EXISTS connections_follower_following_idx ON connections(follower_id, following_id);

-- Enable Row Level Security
ALTER TABLE connections ENABLE ROW LEVEL SECURITY;

-- Connections policies
CREATE POLICY "Connections are viewable by everyone"
  ON connections FOR SELECT
  USING (true);

CREATE POLICY "Users can follow others"
  ON connections FOR INSERT
  WITH CHECK (auth.uid() = follower_id);

CREATE POLICY "Users can unfollow others"
  ON connections FOR DELETE
  USING (auth.uid() = follower_id);

-- Create a view for connection statistics
CREATE OR REPLACE VIEW connection_stats AS
SELECT 
  p.id as user_id,
  COALESCE(followers.count, 0) as followers_count,
  COALESCE(following.count, 0) as following_count
FROM profiles p
LEFT JOIN (
  SELECT following_id, COUNT(*) as count
  FROM connections
  GROUP BY following_id
) followers ON p.id = followers.following_id
LEFT JOIN (
  SELECT follower_id, COUNT(*) as count
  FROM connections
  GROUP BY follower_id
) following ON p.id = following.follower_id;

-- Function to get connection status between two users
CREATE OR REPLACE FUNCTION get_connection_status(user_id uuid, other_user_id uuid)
RETURNS TABLE(
  is_following boolean,
  is_followed_by boolean,
  mutual_connection boolean
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    EXISTS(SELECT 1 FROM connections WHERE follower_id = user_id AND following_id = other_user_id) as is_following,
    EXISTS(SELECT 1 FROM connections WHERE follower_id = other_user_id AND following_id = user_id) as is_followed_by,
    EXISTS(SELECT 1 FROM connections WHERE follower_id = user_id AND following_id = other_user_id) AND
    EXISTS(SELECT 1 FROM connections WHERE follower_id = other_user_id AND following_id = user_id) as mutual_connection;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get mutual connections between two users
CREATE OR REPLACE FUNCTION get_mutual_connections(user_id uuid, other_user_id uuid)
RETURNS TABLE(
  mutual_connection_id uuid,
  name text,
  avatar_url text,
  sport text,
  verified boolean
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id,
    p.name,
    p.avatar_url,
    p.sport,
    p.verified
  FROM profiles p
  WHERE p.id IN (
    -- Users that both user_id and other_user_id follow
    SELECT c1.following_id
    FROM connections c1
    WHERE c1.follower_id = user_id
    INTERSECT
    SELECT c2.following_id
    FROM connections c2
    WHERE c2.follower_id = other_user_id
  )
  ORDER BY p.name;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get suggested connections (users followed by people you follow)
CREATE OR REPLACE FUNCTION get_suggested_connections(user_id uuid, limit_count integer DEFAULT 10)
RETURNS TABLE(
  suggested_user_id uuid,
  name text,
  avatar_url text,
  sport text,
  user_position text,
  location text,
  verified boolean,
  mutual_connections_count bigint
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id,
    p.name,
    p.avatar_url,
    p.sport,
    p."position", -- Quote the reserved keyword
    p.location,
    p.verified,
    COUNT(DISTINCT mutual.following_id) as mutual_connections_count
  FROM profiles p
  -- Find users followed by people that user_id follows
  JOIN connections suggested ON suggested.following_id = p.id
  JOIN connections user_following ON user_following.following_id = suggested.follower_id
  -- Count mutual connections
  LEFT JOIN connections mutual ON mutual.follower_id = user_id AND mutual.following_id = suggested.follower_id
  WHERE 
    user_following.follower_id = user_id -- People that user_id follows
    AND p.id != user_id -- Don't suggest the user themselves
    AND NOT EXISTS ( -- Don't suggest people already followed
      SELECT 1 FROM connections 
      WHERE follower_id = user_id AND following_id = p.id
    )
  GROUP BY p.id, p.name, p.avatar_url, p.sport, p."position", p.location, p.verified
  ORDER BY mutual_connections_count DESC, p.name
  LIMIT limit_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add connection counts to profiles (for caching)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'followers_count'
  ) THEN
    ALTER TABLE profiles ADD COLUMN followers_count integer DEFAULT 0;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'following_count'
  ) THEN
    ALTER TABLE profiles ADD COLUMN following_count integer DEFAULT 0;
  END IF;
END $$;

-- Function to update connection counts
CREATE OR REPLACE FUNCTION update_connection_counts()
RETURNS TRIGGER AS $$
BEGIN
  -- Update follower count for the user being followed/unfollowed
  IF TG_OP = 'INSERT' THEN
    UPDATE profiles 
    SET followers_count = (
      SELECT COUNT(*) FROM connections WHERE following_id = NEW.following_id
    )
    WHERE id = NEW.following_id;
    
    -- Update following count for the user who followed
    UPDATE profiles 
    SET following_count = (
      SELECT COUNT(*) FROM connections WHERE follower_id = NEW.follower_id
    )
    WHERE id = NEW.follower_id;
    
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE profiles 
    SET followers_count = (
      SELECT COUNT(*) FROM connections WHERE following_id = OLD.following_id
    )
    WHERE id = OLD.following_id;
    
    -- Update following count for the user who unfollowed
    UPDATE profiles 
    SET following_count = (
      SELECT COUNT(*) FROM connections WHERE follower_id = OLD.follower_id
    )
    WHERE id = OLD.follower_id;
    
    RETURN OLD;
  END IF;
  
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to update connection counts
DROP TRIGGER IF EXISTS update_connection_counts_trigger ON connections;
CREATE TRIGGER update_connection_counts_trigger
  AFTER INSERT OR DELETE ON connections
  FOR EACH ROW
  EXECUTE FUNCTION update_connection_counts();

-- Initialize connection counts for existing profiles
UPDATE profiles 
SET 
  followers_count = COALESCE((
    SELECT COUNT(*) FROM connections WHERE following_id = profiles.id
  ), 0),
  following_count = COALESCE((
    SELECT COUNT(*) FROM connections WHERE follower_id = profiles.id
  ), 0);