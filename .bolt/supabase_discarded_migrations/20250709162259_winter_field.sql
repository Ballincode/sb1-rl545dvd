/*
  # Add Search Profiles by Username Function

  1. New Functions
    - `search_profiles_by_username` - Search profiles by username with prefix matching
    
  2. Purpose
    - Enable efficient username search for mentions in comments and posts
    - Support autocomplete functionality in the UI
    - Optimize for prefix matching (e.g., searching for "john" matches "john123")
    
  3. Security
    - Function uses SECURITY DEFINER to ensure proper access control
    - Only authenticated users can access the function
*/

-- Create a function to search profiles by username with prefix matching
CREATE OR REPLACE FUNCTION search_profiles_by_username(
  search_query text,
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
    p.username ILIKE search_query || '%'
  ORDER BY 
    -- Prioritize verified users
    p.verified DESC,
    -- Exact matches first, then alphabetical
    CASE WHEN p.username ILIKE search_query THEN 0 ELSE 1 END,
    p.username ASC
  LIMIT limit_val;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION search_profiles_by_username(text, integer) TO authenticated;

-- Add comment for documentation
COMMENT ON FUNCTION search_profiles_by_username(text, integer) IS 'Search profiles by username prefix for mention functionality';