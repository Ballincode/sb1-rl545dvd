/*
  # Fix Send Message Function

  1. Fixes
    - Fix ambiguous column reference "conversation_id" in send_message function
    - Fix auth.uid() reference (was incorrectly using uid())
    - Properly qualify all column references with table aliases
    - Ensure proper error handling in messaging functions
    
  2. Changes
    - Update send_message function to properly qualify column references
    - Fix SQL query syntax for sending messages
    - Improve error messages for better debugging
*/

-- Drop the existing function
DROP FUNCTION IF EXISTS send_message(uuid, text);

-- Recreate the function with proper column qualification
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
  
  -- Create notification for recipient
  IF recipient_id IS NOT NULL THEN
    BEGIN
      INSERT INTO notifications (
        user_id,
        actor_id,
        type,
        entity_type,
        entity_id,
        message,
        read
      )
      VALUES (
        recipient_id,
        current_user_id,
        'message',
        'conversation',
        conversation_uuid,
        sender_name || ': ' || message_preview,
        false
      )
      ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
      DO UPDATE SET
        message = sender_name || ': ' || message_preview,
        read = false,
        created_at = now();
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

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION send_message(uuid, text) TO authenticated;