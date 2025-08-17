/*
  # Fix Notification Functions and Triggers

  1. Fixes
    - Properly drop triggers before dropping functions
    - Fix function signatures to avoid ambiguity
    - Ensure proper column qualification in all functions
    - Improve error handling in notification triggers
    
  2. Changes
    - Recreate notification triggers with better implementation
    - Fix parameter handling in notification functions
    - Ensure proper security definer settings
*/

-- First drop the triggers that depend on the functions
DROP TRIGGER IF EXISTS post_like_notification_trigger ON post_likes;
DROP TRIGGER IF EXISTS post_comment_notification_trigger ON post_comments;

-- Now we can safely drop the functions
DROP FUNCTION IF EXISTS notify_post_like();
DROP FUNCTION IF EXISTS notify_post_comment();
DROP FUNCTION IF EXISTS get_user_notifications(integer, integer);
DROP FUNCTION IF EXISTS get_unread_notification_count();

-- Recreate notify_post_like function with proper column qualification
CREATE OR REPLACE FUNCTION notify_post_like()
RETURNS TRIGGER AS $$
DECLARE
  post_author_id uuid;
  post_content text;
  liker_name text;
  notification_message text;
  content_preview text;
BEGIN
  -- Get the post author and content
  SELECT posts.user_id, posts.content 
  INTO post_author_id, post_content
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
  
  -- Create content preview (first 30 characters)
  content_preview := LEFT(post_content, 30);
  IF LENGTH(post_content) > 30 THEN
    content_preview := content_preview || '...';
  END IF;
  
  -- Create notification message
  notification_message := liker_name || ' liked your post: "' || content_preview || '"';
  
  -- Create notification with error handling
  BEGIN
    INSERT INTO notifications (
      user_id,
      actor_id,
      type,
      entity_type,
      entity_id,
      message,
      read
    ) VALUES (
      post_author_id,
      NEW.user_id,
      'like',
      'post',
      NEW.post_id,
      notification_message,
      false
    )
    ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
    DO UPDATE SET
      message = notification_message,
      read = false,
      created_at = now();
  EXCEPTION WHEN OTHERS THEN
    -- Log error but don't fail the transaction
    RAISE NOTICE 'Error creating like notification: %', SQLERRM;
  END;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate notify_post_comment function with proper column qualification
CREATE OR REPLACE FUNCTION notify_post_comment()
RETURNS TRIGGER AS $$
DECLARE
  post_author_id uuid;
  commenter_name text;
  comment_preview text;
  notification_message text;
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
  
  -- Create comment preview (first 40 characters)
  comment_preview := LEFT(NEW.content, 40);
  IF LENGTH(NEW.content) > 40 THEN
    comment_preview := comment_preview || '...';
  END IF;
  
  -- Create notification message
  notification_message := commenter_name || ' commented on your post: "' || comment_preview || '"';
  
  -- Create notification with error handling
  BEGIN
    INSERT INTO notifications (
      user_id,
      actor_id,
      type,
      entity_type,
      entity_id,
      message,
      read
    ) VALUES (
      post_author_id,
      NEW.user_id,
      'comment',
      'post',
      NEW.post_id,
      notification_message,
      false
    )
    ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
    DO UPDATE SET
      message = notification_message,
      read = false,
      created_at = now();
  EXCEPTION WHEN OTHERS THEN
    -- Log error but don't fail the transaction
    RAISE NOTICE 'Error creating comment notification: %', SQLERRM;
  END;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create get_user_notifications with explicit user_uuid parameter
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

-- Create get_unread_notification_count with explicit user_uuid parameter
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