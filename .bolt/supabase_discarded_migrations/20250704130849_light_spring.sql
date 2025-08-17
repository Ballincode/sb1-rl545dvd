/*
  # Fix ambiguous actor_id column references

  1. Database Functions
    - Update notification-related functions to properly qualify actor_id column references
    - Ensure all column references are unambiguous in joins and queries
  
  2. Security
    - Maintain existing RLS policies
    - Preserve all existing functionality
*/

-- Drop and recreate the get_user_notifications function with proper column qualification
DROP FUNCTION IF EXISTS get_user_notifications(uuid, integer, integer);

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
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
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
$$;

-- Drop and recreate the get_unread_notification_count function
DROP FUNCTION IF EXISTS get_unread_notification_count(uuid);

CREATE OR REPLACE FUNCTION get_unread_notification_count(
  user_uuid uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  unread_count integer;
BEGIN
  SELECT COUNT(*)::integer
  INTO unread_count
  FROM notifications n
  WHERE n.user_id = user_uuid AND n.read = false;
  
  RETURN COALESCE(unread_count, 0);
END;
$$;

-- Drop and recreate the mark_notification_read function
DROP FUNCTION IF EXISTS mark_notification_read(uuid);

CREATE OR REPLACE FUNCTION mark_notification_read(
  notification_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id uuid;
  updated_count integer;
BEGIN
  -- Get the current authenticated user
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RETURN false;
  END IF;
  
  -- Update the notification if it belongs to the current user
  UPDATE notifications n
  SET read = true
  WHERE n.id = notification_id 
    AND n.user_id = current_user_id
    AND n.read = false;
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  
  RETURN updated_count > 0;
END;
$$;

-- Drop and recreate the mark_all_notifications_read function
DROP FUNCTION IF EXISTS mark_all_notifications_read();

CREATE OR REPLACE FUNCTION mark_all_notifications_read()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id uuid;
  updated_count integer;
BEGIN
  -- Get the current authenticated user
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RETURN 0;
  END IF;
  
  -- Update all unread notifications for the current user
  UPDATE notifications n
  SET read = true
  WHERE n.user_id = current_user_id
    AND n.read = false;
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  
  RETURN updated_count;
END;
$$;

-- Drop and recreate the create_notification function
DROP FUNCTION IF EXISTS create_notification(uuid, uuid, text, text, uuid, text);

CREATE OR REPLACE FUNCTION create_notification(
  recipient_id uuid,
  actor_id uuid,
  notification_type text,
  entity_type text,
  entity_id uuid,
  message text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  notification_id uuid;
BEGIN
  -- Insert the notification
  INSERT INTO notifications (user_id, actor_id, type, entity_type, entity_id, message)
  VALUES (recipient_id, actor_id, notification_type, entity_type, entity_id, message)
  RETURNING id INTO notification_id;
  
  RETURN notification_id;
END;
$$;

-- Update the notify_post_like function to properly qualify column references
CREATE OR REPLACE FUNCTION notify_post_like()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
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
  ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) DO NOTHING;
  
  RETURN NEW;
END;
$$;

-- Update the notify_post_comment function to properly qualify column references
CREATE OR REPLACE FUNCTION notify_post_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  post_author_id uuid;
  commenter_name text;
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
  
  -- Create notification
  INSERT INTO notifications (user_id, actor_id, type, entity_type, entity_id, message)
  VALUES (
    post_author_id,
    NEW.user_id,
    'comment',
    'post',
    NEW.post_id,
    commenter_name || ' commented on your post'
  )
  ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) DO NOTHING;
  
  RETURN NEW;
END;
$$;