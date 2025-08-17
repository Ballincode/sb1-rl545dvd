/*
  # Fix Notification Functions - Resolve Function Overloading

  1. Drop existing functions that have parameter conflicts
  2. Recreate functions with proper signatures
  3. Ensure proper permissions are granted
  
  This migration fixes the "could not choose the best candidate function" errors
  by removing function overloading conflicts.
*/

-- Drop existing functions that have parameter conflicts
-- We need to drop triggers first, then functions, then recreate everything

-- Drop triggers that depend on the functions
DROP TRIGGER IF EXISTS post_like_notification_trigger ON post_likes;
DROP TRIGGER IF EXISTS post_comment_notification_trigger ON post_comments;

-- Drop the existing functions with their exact signatures
DROP FUNCTION IF EXISTS get_user_notifications(uuid, integer, integer);
DROP FUNCTION IF EXISTS get_user_notifications(integer, integer);
DROP FUNCTION IF EXISTS get_unread_notification_count(uuid);
DROP FUNCTION IF EXISTS get_unread_notification_count();

-- Recreate get_user_notifications with a single, clear signature
CREATE OR REPLACE FUNCTION get_user_notifications(
  user_uuid uuid,
  limit_count integer DEFAULT 50,
  offset_count integer DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  type text,
  entity_type text,
  entity_id uuid,
  message text,
  read boolean,
  created_at timestamptz,
  actor_id uuid,
  actor_name text,
  actor_avatar_url text,
  actor_sport text,
  actor_verified boolean
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    n.id,
    n.type,
    n.entity_type,
    n.entity_id,
    n.message,
    n.read,
    n.created_at,
    n.actor_id,
    p.name as actor_name,
    p.avatar_url as actor_avatar_url,
    p.sport as actor_sport,
    p.verified as actor_verified
  FROM notifications n
  LEFT JOIN profiles p ON p.id = n.actor_id
  WHERE n.user_id = user_uuid
  ORDER BY n.created_at DESC
  LIMIT limit_count
  OFFSET offset_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate get_unread_notification_count with a single, clear signature
CREATE OR REPLACE FUNCTION get_unread_notification_count(user_uuid uuid)
RETURNS integer AS $$
BEGIN
  RETURN (
    SELECT COUNT(*)::integer
    FROM notifications n
    WHERE n.user_id = user_uuid
      AND n.read = false
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate the notification trigger functions (they may have been dropped)
CREATE OR REPLACE FUNCTION notify_post_like()
RETURNS TRIGGER AS $$
DECLARE
  post_owner_id uuid;
  actor_name text;
  notification_message text;
BEGIN
  -- Get the post owner and actor name
  SELECT p.user_id, pr.name INTO post_owner_id, actor_name
  FROM posts p
  LEFT JOIN profiles pr ON NEW.user_id = pr.id
  WHERE p.id = NEW.post_id;
  
  -- Create notification message
  notification_message := actor_name || ' liked your post';
  
  -- Create notification
  PERFORM create_notification(
    post_owner_id,
    NEW.user_id,
    'like',
    'post',
    NEW.post_id,
    notification_message
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION notify_post_comment()
RETURNS TRIGGER AS $$
DECLARE
  post_owner_id uuid;
  actor_name text;
  notification_message text;
  comment_preview text;
BEGIN
  -- Get the post owner and actor name
  SELECT p.user_id, pr.name INTO post_owner_id, actor_name
  FROM posts p
  LEFT JOIN profiles pr ON NEW.user_id = pr.id
  WHERE p.id = NEW.post_id;
  
  -- Create comment preview (first 50 characters)
  comment_preview := LEFT(NEW.content, 50);
  IF LENGTH(NEW.content) > 50 THEN
    comment_preview := comment_preview || '...';
  END IF;
  
  -- Create notification message
  notification_message := actor_name || ' commented on your post: "' || comment_preview || '"';
  
  -- Create notification
  PERFORM create_notification(
    post_owner_id,
    NEW.user_id,
    'comment',
    'post',
    NEW.post_id,
    notification_message
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate the triggers
CREATE TRIGGER post_like_notification_trigger
  AFTER INSERT ON post_likes
  FOR EACH ROW
  EXECUTE FUNCTION notify_post_like();

CREATE TRIGGER post_comment_notification_trigger
  AFTER INSERT ON post_comments
  FOR EACH ROW
  EXECUTE FUNCTION notify_post_comment();

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION get_user_notifications(uuid, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION get_unread_notification_count(uuid) TO authenticated;