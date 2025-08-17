/*
  # Add searchProfilesByUsername Function

  1. New Functions
    - `searchProfilesByUsername` - Search profiles by username prefix for mention functionality
    
  2. Purpose
    - Enable searching for users by username when mentioning them in comments or posts
    - Support autocomplete functionality in the UI
    - Return user details needed for mentions (id, name, username, avatar, verified status)
*/

-- Create a function to search profiles by username with prefix matching
CREATE OR REPLACE FUNCTION searchProfilesByUsername(
  query text,
  limit_val integer DEFAULT 5
)
RETURNS TABLE (
  id uuid,
  name text,
  username text,
  avatar_url text,
  verified boolean
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id,
    p.name,
    p.username,
    p.avatar_url,
    p.verified
  FROM profiles p
  WHERE 
    -- Prefix matching for username (e.g., "john" matches "john123")
    p.username ILIKE query || '%'
  ORDER BY 
    -- Prioritize verified users
    p.verified DESC,
    -- Exact matches first, then alphabetical
    CASE WHEN p.username ILIKE query THEN 0 ELSE 1 END,
    p.username ASC
  LIMIT limit_val;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION searchProfilesByUsername(text, integer) TO authenticated;

-- Add comment for documentation
COMMENT ON FUNCTION searchProfilesByUsername(text, integer) IS 'Search profiles by username prefix for mention functionality';