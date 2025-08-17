/*
  # Fix Like Notifications System

  1. Database Functions
    - Create or replace notification functions with proper error handling
    - Ensure triggers are properly set up for post likes
    - Add debugging and logging capabilities

  2. Triggers
    - Ensure post_like_notification_trigger is properly configured
    - Add rate limiting trigger for likes

  3. Security
    - Maintain RLS policies for notifications table
    - Ensure proper permissions for notification creation
*/

-- Create or replace the notification function with better error handling
CREATE OR REPLACE FUNCTION notify_post_like()
RETURNS TRIGGER AS $$
DECLARE
  post_owner_id uuid;
  liker_profile profiles%ROWTYPE;
  post_content text;
  notification_message text;
BEGIN
  -- Get the post owner ID
  SELECT user_id, content INTO post_owner_id, post_content
  FROM posts 
  WHERE id = NEW.post_id;
  
  -- Don't notify if user likes their own post
  IF post_owner_id = NEW.user_id THEN
    RETURN NEW;
  END IF;
  
  -- Get the liker's profile information
  SELECT * INTO liker_profile
  FROM profiles 
  WHERE id = NEW.user_id;
  
  -- Create notification message
  notification_message := liker_profile.name || ' liked your post';
  
  -- Insert notification with proper error handling
  BEGIN
    INSERT INTO notifications (
      user_id,
      actor_id,
      type,
      entity_type,
      entity_id,
      message
    ) VALUES (
      post_owner_id,
      NEW.user_id,
      'like',
      'post',
      NEW.post_id::text,
      notification_message
    );
    
    -- Log successful notification creation
    RAISE NOTICE 'Notification created for post like: user_id=%, actor_id=%, post_id=%', 
      post_owner_id, NEW.user_id, NEW.post_id;
      
  EXCEPTION WHEN unique_violation THEN
    -- Notification already exists, which is fine
    RAISE NOTICE 'Duplicate notification prevented for post like: user_id=%, actor_id=%, post_id=%', 
      post_owner_id, NEW.user_id, NEW.post_id;
  WHEN OTHERS THEN
    -- Log any other errors but don't fail the like operation
    RAISE WARNING 'Failed to create notification for post like: %, SQLSTATE: %', SQLERRM, SQLSTATE;
  END;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create or replace the rate limiting function
CREATE OR REPLACE FUNCTION check_like_rate_limit()
RETURNS TRIGGER AS $$
DECLARE
  recent_likes_count integer;
BEGIN
  -- Count likes from this user in the last minute
  SELECT COUNT(*)
  INTO recent_likes_count
  FROM post_likes
  WHERE user_id = NEW.user_id
    AND created_at > NOW() - INTERVAL '1 minute';
  
  -- Allow up to 10 likes per minute
  IF recent_likes_count >= 10 THEN
    RAISE EXCEPTION 'Rate limit exceeded. Please wait before liking more posts.';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Ensure the triggers exist and are properly configured
DROP TRIGGER IF EXISTS post_like_notification_trigger ON post_likes;
CREATE TRIGGER post_like_notification_trigger
  AFTER INSERT ON post_likes
  FOR EACH ROW
  EXECUTE FUNCTION notify_post_like();

DROP TRIGGER IF EXISTS like_rate_limit_trigger ON post_likes;
CREATE TRIGGER like_rate_limit_trigger
  BEFORE INSERT ON post_likes
  FOR EACH ROW
  EXECUTE FUNCTION check_like_rate_limit();

-- Test the notification system with a simple function
CREATE OR REPLACE FUNCTION test_notification_system(
  test_user_id uuid,
  test_actor_id uuid,
  test_post_id uuid
)
RETURNS boolean AS $$
BEGIN
  -- Try to insert a test notification
  INSERT INTO notifications (
    user_id,
    actor_id,
    type,
    entity_type,
    entity_id,
    message
  ) VALUES (
    test_user_id,
    test_actor_id,
    'like',
    'post',
    test_post_id::text,
    'Test notification for like system'
  );
  
  RETURN true;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Test notification failed: %, SQLSTATE: %', SQLERRM, SQLSTATE;
  RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create a function to get notification debug info
CREATE OR REPLACE FUNCTION get_notification_debug_info(
  check_user_id uuid DEFAULT NULL
)
RETURNS TABLE (
  total_notifications bigint,
  unread_notifications bigint,
  recent_notifications bigint,
  like_notifications bigint,
  user_has_notifications boolean
) AS $$
BEGIN
  -- If no user specified, use the current authenticated user
  IF check_user_id IS NULL THEN
    check_user_id := auth.uid();
  END IF;
  
  -- Return debug information
  RETURN QUERY
  SELECT 
    (SELECT COUNT(*) FROM notifications WHERE user_id = check_user_id),
    (SELECT COUNT(*) FROM notifications WHERE user_id = check_user_id AND read = false),
    (SELECT COUNT(*) FROM notifications WHERE user_id = check_user_id AND created_at > NOW() - INTERVAL '1 hour'),
    (SELECT COUNT(*) FROM notifications WHERE user_id = check_user_id AND type = 'like'),
    (SELECT COUNT(*) > 0 FROM notifications WHERE user_id = check_user_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;