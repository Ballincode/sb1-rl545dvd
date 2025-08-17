/*
  # Add Username Mention Support

  1. New Functions
    - `search_profiles` - Enhanced search function with username support
    - `process_mentions` - Function to extract and process @mentions in content
    - `notify_mentioned_users` - Function to notify users when mentioned
    
  2. Triggers
    - Add trigger to detect and process mentions in posts and comments
    - Create notifications for mentioned users
    
  3. Indexes
    - Add index on username for faster mention lookups
    - Optimize search performance for mentions
*/

-- Create a function to search profiles with better username support
CREATE OR REPLACE FUNCTION search_profiles(
  search_query text,
  limit_val integer DEFAULT 20,
  offset_val integer DEFAULT 0
)
RETURNS SETOF profiles AS $$
BEGIN
  RETURN QUERY
  SELECT p.*
  FROM profiles p
  WHERE 
    p.name ILIKE '%' || search_query || '%' OR
    p.username ILIKE '%' || search_query || '%' OR
    p.sport ILIKE '%' || search_query || '%' OR
    p.position ILIKE '%' || search_query || '%' OR
    p.location ILIKE '%' || search_query || '%'
  ORDER BY 
    p.verified DESC,
    -- Prioritize username matches
    CASE WHEN p.username ILIKE search_query || '%' THEN 0
         WHEN p.username ILIKE '%' || search_query || '%' THEN 1
         ELSE 2
    END,
    p.created_at DESC
  LIMIT limit_val
  OFFSET offset_val;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to extract mentions from content
CREATE OR REPLACE FUNCTION extract_mentions(content text)
RETURNS text[] AS $$
DECLARE
  mentions text[];
BEGIN
  -- Extract all @username mentions using regex
  SELECT ARRAY(
    SELECT DISTINCT substring(mention FROM 2) -- Remove the @ symbol
    FROM regexp_matches(content, '@([a-zA-Z0-9_]{3,30})\b', 'g') AS mention
  ) INTO mentions;
  
  RETURN mentions;
END;
$$ LANGUAGE plpgsql;

-- Function to process mentions in post content
CREATE OR REPLACE FUNCTION process_post_mentions()
RETURNS TRIGGER AS $$
DECLARE
  mentions text[];
  mentioned_user_id uuid;
  post_author_name text;
BEGIN
  -- Skip processing if content hasn't changed or is NULL
  IF (TG_OP = 'UPDATE' AND OLD.content = NEW.content) OR NEW.content IS NULL THEN
    RETURN NEW;
  END IF;
  
  -- Extract mentions from content
  mentions := extract_mentions(NEW.content);
  
  -- Get post author name for notification
  SELECT name INTO post_author_name
  FROM profiles
  WHERE id = NEW.user_id;
  
  -- Process each mention
  FOREACH mention IN ARRAY mentions
  LOOP
    -- Find the user by username
    SELECT id INTO mentioned_user_id
    FROM profiles
    WHERE username = mention;
    
    -- If user exists and is not the post author, create a notification
    IF mentioned_user_id IS NOT NULL AND mentioned_user_id != NEW.user_id THEN
      -- Create notification
      INSERT INTO notifications (
        user_id,
        actor_id,
        type,
        entity_type,
        entity_id,
        message,
        read
      )
      VALUES (
        mentioned_user_id,
        NEW.user_id,
        'mention',
        'post',
        NEW.id,
        post_author_name || ' mentioned you in a post',
        false
      )
      ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
      DO UPDATE SET
        message = post_author_name || ' mentioned you in a post',
        read = false,
        created_at = now();
    END IF;
  END LOOP;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to process mentions in comment content
CREATE OR REPLACE FUNCTION process_comment_mentions()
RETURNS TRIGGER AS $$
DECLARE
  mentions text[];
  mentioned_user_id uuid;
  comment_author_name text;
BEGIN
  -- Skip processing if content hasn't changed or is NULL
  IF (TG_OP = 'UPDATE' AND OLD.content = NEW.content) OR NEW.content IS NULL THEN
    RETURN NEW;
  END IF;
  
  -- Extract mentions from content
  mentions := extract_mentions(NEW.content);
  
  -- Get comment author name for notification
  SELECT name INTO comment_author_name
  FROM profiles
  WHERE id = NEW.user_id;
  
  -- Process each mention
  FOREACH mention IN ARRAY mentions
  LOOP
    -- Find the user by username
    SELECT id INTO mentioned_user_id
    FROM profiles
    WHERE username = mention;
    
    -- If user exists and is not the comment author, create a notification
    IF mentioned_user_id IS NOT NULL AND mentioned_user_id != NEW.user_id THEN
      -- Create notification
      INSERT INTO notifications (
        user_id,
        actor_id,
        type,
        entity_type,
        entity_id,
        message,
        read
      )
      VALUES (
        mentioned_user_id,
        NEW.user_id,
        'mention',
        'comment',
        NEW.id,
        comment_author_name || ' mentioned you in a comment',
        false
      )
      ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
      DO UPDATE SET
        message = comment_author_name || ' mentioned you in a comment',
        read = false,
        created_at = now();
    END IF;
  END LOOP;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for mention processing
DROP TRIGGER IF EXISTS process_post_mentions_trigger ON posts;
CREATE TRIGGER process_post_mentions_trigger
  AFTER INSERT OR UPDATE OF content ON posts
  FOR EACH ROW
  EXECUTE FUNCTION process_post_mentions();

DROP TRIGGER IF EXISTS process_comment_mentions_trigger ON post_comments;
CREATE TRIGGER process_comment_mentions_trigger
  AFTER INSERT OR UPDATE OF content ON post_comments
  FOR EACH ROW
  EXECUTE FUNCTION process_comment_mentions();

-- Update notifications type check to include mentions
DO $$
BEGIN
  -- Drop the existing constraint if it exists
  ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
  
  -- Add the new constraint with mention type
  ALTER TABLE notifications ADD CONSTRAINT notifications_type_check 
  CHECK (type IN ('like', 'comment', 'follow', 'mention', 'connection_request', 'message'));
END $$;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION search_profiles(text, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION extract_mentions(text) TO authenticated;

-- Add index for username lookups if it doesn't exist
CREATE INDEX IF NOT EXISTS profiles_username_idx ON profiles(username);