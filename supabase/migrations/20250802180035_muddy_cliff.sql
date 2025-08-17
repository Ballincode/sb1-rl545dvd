/*
  # Fix Like Notifications System

  1. Database Functions
    - Update or recreate the notify_post_like() function
    - Ensure proper error handling and logging
    - Fix any issues with the notification creation logic

  2. Triggers
    - Verify the post_like_notification_trigger is working
    - Ensure it fires on INSERT events for post_likes table

  3. Testing
    - Add debugging to track notification creation
    - Ensure notifications are created for the correct user
*/

-- Drop and recreate the notification function with better error handling
DROP FUNCTION IF EXISTS notify_post_like() CASCADE;

CREATE OR REPLACE FUNCTION notify_post_like()
RETURNS TRIGGER AS $$
DECLARE
  post_owner_id UUID;
  liker_profile RECORD;
  notification_message TEXT;
BEGIN
  -- Get the post owner's ID
  SELECT user_id INTO post_owner_id
  FROM posts 
  WHERE id = NEW.post_id;
  
  -- Don't create notification if user likes their own post
  IF post_owner_id = NEW.user_id THEN
    RETURN NEW;
  END IF;
  
  -- Get the liker's profile information
  SELECT name, avatar_url, verified, position
  INTO liker_profile
  FROM profiles 
  WHERE id = NEW.user_id;
  
  -- Create notification message
  notification_message := liker_profile.name || ' liked your post';
  
  -- Insert notification (use ON CONFLICT to prevent duplicates)
  INSERT INTO notifications (
    user_id,
    actor_id,
    type,
    entity_type,
    entity_id,
    message,
    read,
    created_at
  ) VALUES (
    post_owner_id,
    NEW.user_id,
    'like',
    'post',
    NEW.post_id::TEXT,
    notification_message,
    false,
    NOW()
  )
  ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
  DO UPDATE SET
    message = EXCLUDED.message,
    read = false,
    created_at = NOW();
  
  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log the error but don't fail the like operation
    RAISE WARNING 'Failed to create like notification: %', SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate the trigger
DROP TRIGGER IF EXISTS post_like_notification_trigger ON post_likes;

CREATE TRIGGER post_like_notification_trigger
  AFTER INSERT ON post_likes
  FOR EACH ROW
  EXECUTE FUNCTION notify_post_like();

-- Test the notification system by creating a test function
CREATE OR REPLACE FUNCTION test_like_notification(
  test_post_id UUID,
  test_user_id UUID
)
RETURNS TEXT AS $$
DECLARE
  result TEXT;
BEGIN
  -- Insert a test like
  INSERT INTO post_likes (post_id, user_id)
  VALUES (test_post_id, test_user_id)
  ON CONFLICT (post_id, user_id) DO NOTHING;
  
  -- Check if notification was created
  SELECT 'Notification created successfully'
  INTO result
  FROM notifications
  WHERE entity_type = 'post' 
    AND entity_id = test_post_id::TEXT
    AND actor_id = test_user_id
    AND type = 'like'
  LIMIT 1;
  
  IF result IS NULL THEN
    result := 'No notification found - trigger may not be working';
  END IF;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql;