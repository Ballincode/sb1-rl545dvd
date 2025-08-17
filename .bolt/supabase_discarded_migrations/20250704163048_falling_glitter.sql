/*
  # Fix Messaging System Display Issues

  1. Fixes
    - Fix issue with messages not appearing in chat after sending
    - Ensure proper parameter names in send_message function
    - Fix message ordering in conversations
    - Prevent message notifications from appearing in general notifications
    
  2. Changes
    - Update send_message function to use consistent parameter names
    - Change message ordering in get_conversation_messages to ASC (oldest first)
    - Add show_in_notifications flag to control notification visibility
    - Update notification functions to respect the show_in_notifications flag
*/

-- Drop the existing function
DROP FUNCTION IF EXISTS send_message(uuid, text);

-- Recreate the function with proper parameter names
CREATE OR REPLACE FUNCTION send_message(
  conversation_uuid uuid,
  message_content text
)
RETURNS json AS $$
DECLARE
  current_user_id uuid;
  message_id uuid;
  sent_at timestamptz;
  recipient_id uuid;
  sender_name text;
  message_preview text;
BEGIN
  -- Get current user ID
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  -- Validate content
  IF message_content IS NULL OR trim(message_content) = '' THEN
    RAISE EXCEPTION 'Message content cannot be empty';
  END IF;
  
  IF length(message_content) > 2000 THEN
    RAISE EXCEPTION 'Message content too long (max 2000 characters)';
  END IF;
  
  -- Check if user is part of the conversation
  IF NOT EXISTS (
    SELECT 1 FROM conversation_participants cp
    WHERE cp.conversation_id = conversation_uuid
    AND cp.user_id = current_user_id
  ) THEN
    RAISE EXCEPTION 'User is not part of this conversation';
  END IF;
  
  -- Insert message
  INSERT INTO messages (conversation_id, sender_id, content, created_at)
  VALUES (conversation_uuid, current_user_id, message_content, now())
  RETURNING id, created_at INTO message_id, sent_at;
  
  -- Update conversation last message and time
  UPDATE conversations c
  SET last_message = message_content,
      last_message_time = sent_at,
      updated_at = sent_at
  WHERE c.id = conversation_uuid;
  
  -- Get recipient ID for notification
  SELECT cp.user_id INTO recipient_id
  FROM conversation_participants cp
  WHERE cp.conversation_id = conversation_uuid
  AND cp.user_id != current_user_id
  LIMIT 1;
  
  -- Get sender name for notification
  SELECT p.name INTO sender_name
  FROM profiles p
  WHERE p.id = current_user_id;
  
  -- Create message preview (first 30 characters)
  message_preview := LEFT(message_content, 30);
  IF LENGTH(message_content) > 30 THEN
    message_preview := message_preview || '...';
  END IF;
  
  -- Create notification for recipient but don't show in notifications tab
  IF recipient_id IS NOT NULL THEN
    BEGIN
      INSERT INTO notifications (
        user_id,
        actor_id,
        type,
        entity_type,
        entity_id,
        message,
        read,
        show_in_notifications
      )
      VALUES (
        recipient_id,
        current_user_id,
        'message',
        'conversation',
        conversation_uuid,
        sender_name || ': ' || message_preview,
        false,
        false  -- Don't show in notifications tab
      )
      ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
      DO UPDATE SET
        message = sender_name || ': ' || message_preview,
        read = false,
        created_at = now(),
        show_in_notifications = false  -- Ensure it's still not shown in notifications tab
      ;
    EXCEPTION WHEN OTHERS THEN
      -- Log error but continue with the function
      RAISE NOTICE 'Error creating message notification: %', SQLERRM;
    END;
  END IF;
  
  RETURN json_build_object(
    'message_id', message_id,
    'sent_at', sent_at
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop the existing function
DROP FUNCTION IF EXISTS get_conversation_messages(uuid, integer, integer);

-- Recreate the function with proper column qualification and sorting
CREATE OR REPLACE FUNCTION get_conversation_messages(
  conversation_uuid uuid,
  limit_count integer DEFAULT 50,
  offset_count integer DEFAULT 0
)
RETURNS TABLE(
  id uuid,
  sender_id uuid,
  sender_name text,
  sender_avatar text,
  sender_verified boolean,
  content text,
  created_at timestamptz,
  is_read boolean,
  read_at timestamptz,
  is_current_user boolean
) AS $$
DECLARE
  current_user_id uuid;
BEGIN
  -- Get current user ID
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  -- Check if user is part of the conversation
  IF NOT EXISTS (
    SELECT 1 FROM conversation_participants cp
    WHERE cp.conversation_id = conversation_uuid
    AND cp.user_id = current_user_id
  ) THEN
    RAISE EXCEPTION 'User is not part of this conversation';
  END IF;
  
  -- Update last read time for current user
  UPDATE conversation_participants cp
  SET last_read_time = now()
  WHERE cp.conversation_id = conversation_uuid
  AND cp.user_id = current_user_id;
  
  -- Mark messages as read
  UPDATE messages m
  SET is_read = true,
      read_at = now()
  WHERE m.conversation_id = conversation_uuid
  AND m.sender_id != current_user_id
  AND m.is_read = false;
  
  -- Return messages in ascending order (oldest first)
  RETURN QUERY
  SELECT 
    m.id,
    m.sender_id,
    p.name as sender_name,
    p.avatar_url as sender_avatar,
    p.verified as sender_verified,
    m.content,
    m.created_at,
    m.is_read,
    m.read_at,
    m.sender_id = current_user_id
  FROM messages m
  JOIN profiles p ON m.sender_id = p.id
  WHERE m.conversation_id = conversation_uuid
  ORDER BY m.created_at ASC
  LIMIT limit_count
  OFFSET offset_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add show_in_notifications column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'notifications' AND column_name = 'show_in_notifications'
  ) THEN
    ALTER TABLE notifications ADD COLUMN show_in_notifications boolean DEFAULT true;
  END IF;
END $$;

-- Update existing message notifications to not show in notifications tab
UPDATE notifications
SET show_in_notifications = false
WHERE type = 'message';

-- Drop the existing function
DROP FUNCTION IF EXISTS get_user_notifications(uuid, integer, integer);

-- Recreate the function to filter out message notifications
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
    AND (n.show_in_notifications = true OR n.show_in_notifications IS NULL)  -- Only show notifications that should be visible
  ORDER BY n.created_at DESC
  LIMIT limit_count
  OFFSET offset_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get unread notification count (excluding messages)
CREATE OR REPLACE FUNCTION get_unread_notification_count(user_uuid uuid)
RETURNS integer AS $$
DECLARE
  unread_count integer;
BEGIN
  SELECT COUNT(*)::integer INTO unread_count
  FROM notifications n
  WHERE n.user_id = user_uuid 
    AND n.read = false
    AND (n.show_in_notifications = true OR n.show_in_notifications IS NULL);  -- Only count notifications that should be visible
  
  RETURN COALESCE(unread_count, 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION send_message(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION get_conversation_messages(uuid, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_notifications(uuid, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION get_unread_notification_count(uuid) TO authenticated;