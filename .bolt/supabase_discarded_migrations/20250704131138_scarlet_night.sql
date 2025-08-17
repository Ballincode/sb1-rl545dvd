/*
  # Fix Ambiguous Column References in Database Functions

  1. Fixes
    - Fix ambiguity in column references by properly qualifying all column names
    - Ensure all functions use proper table aliases
    - Fix notification triggers to properly handle actor references
    
  2. Functions Updated
    - notify_post_like
    - notify_post_comment
    - get_user_notifications
    - get_unread_notification_count
    - mark_notification_read
    - mark_all_notifications_read
    - create_notification
*/

-- Drop triggers first to avoid dependency issues
DROP TRIGGER IF EXISTS post_like_notification_trigger ON post_likes;
DROP TRIGGER IF EXISTS post_comment_notification_trigger ON post_comments;

-- Drop functions with proper signatures to avoid conflicts
DROP FUNCTION IF EXISTS notify_post_like();
DROP FUNCTION IF EXISTS notify_post_comment();
DROP FUNCTION IF EXISTS get_user_notifications(uuid, integer, integer);
DROP FUNCTION IF EXISTS get_unread_notification_count(uuid);
DROP FUNCTION IF EXISTS mark_notification_read(uuid);
DROP FUNCTION IF EXISTS mark_all_notifications_read();
DROP FUNCTION IF EXISTS create_notification(uuid, uuid, text, text, uuid, text);

-- Recreate notify_post_like function with proper column qualification
CREATE OR REPLACE FUNCTION notify_post_like()
RETURNS TRIGGER AS $$
DECLARE
  post_author_id uuid;
  liker_name text;
BEGIN
  -- Get the post author
  SELECT posts.user_id INTO post_author_id
  FROM posts
  WHERE posts.id = NEW.post_id;
  
  -- Don't notify if user likes their own post
  IF post_author_id = NEW.user_id THEN
    RETURN NEW;
  END IF;
  
  -- Get the liker's name
  SELECT profiles.name INTO liker_name
  FROM profiles
  WHERE profiles.id = NEW.user_id;
  
  -- Create notification
  INSERT INTO notifications (user_id, actor_id, type, entity_type, entity_id, message)
  VALUES (
    post_author_id,
    NEW.user_id,
    'like',
    'post',
    NEW.post_id,
    liker_name || ' liked your post'
  )
  ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
  DO UPDATE SET
    read = false,
    created_at = now();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate notify_post_comment function with proper column qualification
CREATE OR REPLACE FUNCTION notify_post_comment()
RETURNS TRIGGER AS $$
DECLARE
  post_author_id uuid;
  commenter_name text;
  comment_preview text;
BEGIN
  -- Get the post author
  SELECT posts.user_id INTO post_author_id
  FROM posts
  WHERE posts.id = NEW.post_id;
  
  -- Don't notify if user comments on their own post
  IF post_author_id = NEW.user_id THEN
    RETURN NEW;
  END IF;
  
  -- Get the commenter's name
  SELECT profiles.name INTO commenter_name
  FROM profiles
  WHERE profiles.id = NEW.user_id;
  
  -- Create comment preview (first 50 characters)
  comment_preview := LEFT(NEW.content, 50);
  IF LENGTH(NEW.content) > 50 THEN
    comment_preview := comment_preview || '...';
  END IF;
  
  -- Create notification
  INSERT INTO notifications (user_id, actor_id, type, entity_type, entity_id, message)
  VALUES (
    post_author_id,
    NEW.user_id,
    'comment',
    'post',
    NEW.post_id,
    commenter_name || ' commented on your post: "' || comment_preview || '"'
  )
  ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
  DO UPDATE SET
    read = false,
    created_at = now(),
    message = commenter_name || ' commented on your post: "' || comment_preview || '"';
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate get_user_notifications with proper table aliases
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
  LEFT JOIN profiles p ON n.actor_id = p.id
  WHERE n.user_id = user_uuid
  ORDER BY n.created_at DESC
  LIMIT limit_count
  OFFSET offset_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate get_unread_notification_count with proper table aliases
CREATE OR REPLACE FUNCTION get_unread_notification_count(user_uuid uuid)
RETURNS integer AS $$
DECLARE
  unread_count integer;
BEGIN
  SELECT COUNT(*)::integer INTO unread_count
  FROM notifications n
  WHERE n.user_id = user_uuid AND n.read = false;
  
  RETURN COALESCE(unread_count, 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate mark_notification_read with proper table aliases
CREATE OR REPLACE FUNCTION mark_notification_read(notification_id uuid)
RETURNS boolean AS $$
DECLARE
  updated_count integer;
BEGIN
  UPDATE notifications n
  SET read = true
  WHERE n.id = notification_id 
    AND n.user_id = auth.uid()
    AND n.read = false;
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count > 0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate mark_all_notifications_read with proper table aliases
CREATE OR REPLACE FUNCTION mark_all_notifications_read()
RETURNS integer AS $$
DECLARE
  updated_count integer;
BEGIN
  UPDATE notifications n
  SET read = true
  WHERE n.user_id = auth.uid() 
    AND n.read = false;
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate create_notification with proper validation
CREATE OR REPLACE FUNCTION create_notification(
  recipient_id uuid,
  actor_id uuid,
  notification_type text,
  entity_type text,
  entity_id uuid,
  message text
)
RETURNS uuid AS $$
DECLARE
  notification_id uuid;
BEGIN
  -- Don't create notification if actor is the same as recipient (no self-notifications)
  IF actor_id = recipient_id THEN
    RETURN NULL;
  END IF;

  -- Insert notification (ON CONFLICT DO UPDATE to handle duplicates)
  INSERT INTO notifications (user_id, actor_id, type, entity_type, entity_id, message)
  VALUES (recipient_id, actor_id, notification_type, entity_type, entity_id, message)
  ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
  DO UPDATE SET 
    created_at = now(),
    read = false,
    message = EXCLUDED.message
  RETURNING id INTO notification_id;

  RETURN notification_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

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
GRANT EXECUTE ON FUNCTION mark_notification_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION mark_all_notifications_read() TO authenticated;
GRANT EXECUTE ON FUNCTION create_notification(uuid, uuid, text, text, uuid, text) TO authenticated;