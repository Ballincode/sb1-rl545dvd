/*
  # Fix ambiguous actor_id column references in notification functions

  1. Drop triggers first to avoid dependency issues
  2. Drop and recreate functions with proper column qualification
  3. Recreate triggers with updated functions
  4. Grant necessary permissions
*/

-- Drop triggers first to avoid dependency issues
DROP TRIGGER IF EXISTS post_like_notification_trigger ON post_likes;
DROP TRIGGER IF EXISTS post_comment_notification_trigger ON post_comments;

-- Now drop functions safely
DROP FUNCTION IF EXISTS notify_post_like();
DROP FUNCTION IF EXISTS notify_post_comment();
DROP FUNCTION IF EXISTS get_user_notifications(integer, integer);
DROP FUNCTION IF EXISTS create_notification(uuid, uuid, text, text, uuid, text);
DROP FUNCTION IF EXISTS mark_notification_read(uuid);
DROP FUNCTION IF EXISTS mark_all_notifications_read();
DROP FUNCTION IF EXISTS get_unread_notification_count();

-- Recreate notify_post_like function with proper column qualification
CREATE OR REPLACE FUNCTION notify_post_like()
RETURNS TRIGGER AS $$
DECLARE
  post_author_id uuid;
BEGIN
  -- Get the post author's ID
  SELECT p.user_id INTO post_author_id
  FROM posts p
  WHERE p.id = NEW.post_id;
  
  -- Don't notify if user likes their own post
  IF post_author_id != NEW.user_id THEN
    INSERT INTO notifications (
      user_id,
      actor_id,
      type,
      entity_type,
      entity_id,
      message
    ) VALUES (
      post_author_id,
      NEW.user_id,
      'like',
      'post',
      NEW.post_id,
      'liked your post'
    )
    ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
    DO NOTHING;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate notify_post_comment function with proper column qualification
CREATE OR REPLACE FUNCTION notify_post_comment()
RETURNS TRIGGER AS $$
DECLARE
  post_author_id uuid;
BEGIN
  -- Get the post author's ID
  SELECT p.user_id INTO post_author_id
  FROM posts p
  WHERE p.id = NEW.post_id;
  
  -- Don't notify if user comments on their own post
  IF post_author_id != NEW.user_id THEN
    INSERT INTO notifications (
      user_id,
      actor_id,
      type,
      entity_type,
      entity_id,
      message
    ) VALUES (
      post_author_id,
      NEW.user_id,
      'comment',
      'post',
      NEW.post_id,
      'commented on your post'
    )
    ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
    DO NOTHING;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate get_user_notifications function with proper table aliases
CREATE OR REPLACE FUNCTION get_user_notifications(limit_count integer DEFAULT 50, offset_count integer DEFAULT 0)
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
  JOIN profiles p ON p.id = n.actor_id
  WHERE n.user_id = auth.uid()
  ORDER BY n.created_at DESC
  LIMIT limit_count
  OFFSET offset_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate create_notification function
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
  INSERT INTO notifications (
    user_id,
    actor_id,
    type,
    entity_type,
    entity_id,
    message
  ) VALUES (
    recipient_id,
    actor_id,
    notification_type,
    entity_type,
    entity_id,
    message
  )
  ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
  DO UPDATE SET
    message = EXCLUDED.message,
    read = false,
    created_at = now()
  RETURNING id INTO notification_id;
  
  RETURN notification_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate mark_notification_read function
CREATE OR REPLACE FUNCTION mark_notification_read(notification_id uuid)
RETURNS boolean AS $$
BEGIN
  UPDATE notifications 
  SET read = true 
  WHERE id = notification_id 
    AND user_id = auth.uid();
  
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate mark_all_notifications_read function
CREATE OR REPLACE FUNCTION mark_all_notifications_read()
RETURNS integer AS $$
DECLARE
  updated_count integer;
BEGIN
  UPDATE notifications 
  SET read = true 
  WHERE user_id = auth.uid() 
    AND read = false;
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate get_unread_notification_count function
CREATE OR REPLACE FUNCTION get_unread_notification_count()
RETURNS integer AS $$
BEGIN
  RETURN (
    SELECT COUNT(*)::integer
    FROM notifications n
    WHERE n.user_id = auth.uid() 
      AND n.read = false
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate triggers with the updated functions
CREATE TRIGGER post_like_notification_trigger
  AFTER INSERT ON post_likes
  FOR EACH ROW
  EXECUTE FUNCTION notify_post_like();

CREATE TRIGGER post_comment_notification_trigger
  AFTER INSERT ON post_comments
  FOR EACH ROW
  EXECUTE FUNCTION notify_post_comment();

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION get_user_notifications(integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION create_notification(uuid, uuid, text, text, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION mark_notification_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION mark_all_notifications_read() TO authenticated;
GRANT EXECUTE ON FUNCTION get_unread_notification_count() TO authenticated;