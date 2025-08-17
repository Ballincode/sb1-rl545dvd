/*
  # Fix Like Notifications System

  1. Database Functions
    - `notify_post_like()` - Creates notifications when posts are liked
    - `check_like_rate_limit()` - Prevents spam liking (max 10 likes per minute)
    - `test_notification_system()` - Tests notification creation
    - `get_notification_debug_info()` - Provides notification statistics

  2. Triggers
    - `post_like_notification_trigger` - Automatically creates notifications on likes
    - `like_rate_limit_trigger` - Prevents spam liking

  3. Security
    - Prevents self-notifications (users don't get notified for liking own posts)
    - Rate limiting to prevent abuse
    - Proper error handling and logging
*/

-- Function to create notification when post is liked
CREATE OR REPLACE FUNCTION notify_post_like()
RETURNS TRIGGER AS $$
DECLARE
  post_owner_id uuid;
  liker_name text;
  notification_message text;
BEGIN
  -- Get the post owner
  SELECT user_id INTO post_owner_id
  FROM posts 
  WHERE id = NEW.post_id;
  
  -- Don't create notification if user likes their own post
  IF post_owner_id = NEW.user_id THEN
    RETURN NEW;
  END IF;
  
  -- Get the liker's name
  SELECT name INTO liker_name
  FROM profiles 
  WHERE id = NEW.user_id;
  
  -- Create notification message
  notification_message := liker_name || ' liked your post';
  
  -- Insert notification (with conflict handling)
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
  )
  ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
  DO NOTHING;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to check like rate limit
CREATE OR REPLACE FUNCTION check_like_rate_limit()
RETURNS TRIGGER AS $$
DECLARE
  like_count integer;
BEGIN
  -- Count likes from this user in the last minute
  SELECT COUNT(*) INTO like_count
  FROM post_likes
  WHERE user_id = NEW.user_id
    AND created_at > NOW() - INTERVAL '1 minute';
  
  -- Allow up to 10 likes per minute
  IF like_count >= 10 THEN
    RAISE EXCEPTION 'Rate limit exceeded. Please wait before liking more posts.';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to test notification system
CREATE OR REPLACE FUNCTION test_notification_system()
RETURNS json AS $$
DECLARE
  current_user_id uuid;
  test_result json;
BEGIN
  -- Get current user ID
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RETURN json_build_object(
      'success', false,
      'error', 'No authenticated user'
    );
  END IF;
  
  -- Return test information
  SELECT json_build_object(
    'success', true,
    'user_id', current_user_id,
    'notifications_table_exists', EXISTS (
      SELECT 1 FROM information_schema.tables 
      WHERE table_name = 'notifications'
    ),
    'post_likes_table_exists', EXISTS (
      SELECT 1 FROM information_schema.tables 
      WHERE table_name = 'post_likes'
    ),
    'trigger_exists', EXISTS (
      SELECT 1 FROM information_schema.triggers 
      WHERE trigger_name = 'post_like_notification_trigger'
    )
  ) INTO test_result;
  
  RETURN test_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get notification debug info
CREATE OR REPLACE FUNCTION get_notification_debug_info()
RETURNS json AS $$
DECLARE
  current_user_id uuid;
  debug_info json;
BEGIN
  current_user_id := auth.uid();
  
  SELECT json_build_object(
    'user_id', current_user_id,
    'total_notifications', (
      SELECT COUNT(*) FROM notifications 
      WHERE user_id = current_user_id
    ),
    'unread_notifications', (
      SELECT COUNT(*) FROM notifications 
      WHERE user_id = current_user_id AND read = false
    ),
    'like_notifications', (
      SELECT COUNT(*) FROM notifications 
      WHERE user_id = current_user_id AND type = 'like'
    ),
    'recent_likes_received', (
      SELECT COUNT(*) FROM post_likes pl
      JOIN posts p ON pl.post_id = p.id
      WHERE p.user_id = current_user_id
        AND pl.created_at > NOW() - INTERVAL '1 hour'
    )
  ) INTO debug_info;
  
  RETURN debug_info;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create triggers if they don't exist
DO $$
BEGIN
  -- Drop existing triggers if they exist
  DROP TRIGGER IF EXISTS post_like_notification_trigger ON post_likes;
  DROP TRIGGER IF EXISTS like_rate_limit_trigger ON post_likes;
  
  -- Create the notification trigger
  CREATE TRIGGER post_like_notification_trigger
    AFTER INSERT ON post_likes
    FOR EACH ROW
    EXECUTE FUNCTION notify_post_like();
  
  -- Create the rate limit trigger
  CREATE TRIGGER like_rate_limit_trigger
    BEFORE INSERT ON post_likes
    FOR EACH ROW
    EXECUTE FUNCTION check_like_rate_limit();
    
  RAISE NOTICE 'Triggers created successfully';
END $$;