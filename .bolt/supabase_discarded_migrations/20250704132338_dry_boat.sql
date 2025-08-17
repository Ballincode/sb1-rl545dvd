/*
  # Fix Duplicate Notifications Issue

  1. Improvements
    - Fix issue with duplicate notifications for comments
    - Ensure proper notification deduplication
    - Improve notification message formatting
    
  2. Changes
    - Update notify_post_comment function to prevent duplicates
    - Add better error handling
    - Ensure proper transaction management
*/

-- Drop the trigger first to avoid dependency issues
DROP TRIGGER IF EXISTS post_comment_notification_trigger ON post_comments;

-- Recreate notify_post_comment function with improved deduplication
CREATE OR REPLACE FUNCTION notify_post_comment()
RETURNS TRIGGER AS $$
DECLARE
  post_author_id uuid;
  commenter_name text;
  comment_preview text;
  notification_message text;
  existing_notification_id uuid;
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
  
  -- Check if a notification already exists for this comment
  SELECT id INTO existing_notification_id
  FROM notifications
  WHERE user_id = post_author_id
    AND actor_id = NEW.user_id
    AND type = 'comment'
    AND entity_type = 'post'
    AND entity_id = NEW.post_id;
  
  -- Create or update notification with error handling
  BEGIN
    IF existing_notification_id IS NULL THEN
      -- Create new notification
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
      );
    ELSE
      -- Update existing notification
      UPDATE notifications
      SET message = notification_message,
          read = false,
          created_at = now()
      WHERE id = existing_notification_id;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    -- Log error but don't fail the transaction
    RAISE NOTICE 'Error creating comment notification: %', SQLERRM;
  END;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate the trigger
CREATE TRIGGER post_comment_notification_trigger
  AFTER INSERT ON post_comments
  FOR EACH ROW
  EXECUTE FUNCTION notify_post_comment();

-- Create a function to clean up duplicate notifications
CREATE OR REPLACE FUNCTION cleanup_duplicate_notifications()
RETURNS integer AS $$
DECLARE
  deleted_count integer;
BEGIN
  WITH duplicates AS (
    SELECT 
      id,
      user_id, 
      actor_id, 
      type, 
      entity_type, 
      entity_id,
      created_at,
      ROW_NUMBER() OVER (
        PARTITION BY user_id, actor_id, type, entity_type, entity_id
        ORDER BY created_at DESC
      ) as row_num
    FROM notifications
  )
  DELETE FROM notifications
  WHERE id IN (
    SELECT id FROM duplicates WHERE row_num > 1
  );
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION cleanup_duplicate_notifications() TO service_role;

-- Run the cleanup function to remove any existing duplicates
SELECT cleanup_duplicate_notifications();