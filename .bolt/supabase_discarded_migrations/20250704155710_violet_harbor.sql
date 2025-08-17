/*
  # Fix ambiguous column reference in send_message function

  1. Database Functions
    - Update `send_message` function to properly qualify column references
    - Fix ambiguous `conversation_id` reference by using table aliases

  2. Security
    - Maintain existing RLS policies and security checks
    - Ensure proper user authentication and authorization
*/

-- Drop the existing function
DROP FUNCTION IF EXISTS send_message(uuid, text);

-- Recreate the function with proper column qualification
CREATE OR REPLACE FUNCTION send_message(
  conversation_id uuid,
  content text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id uuid;
  message_id uuid;
  sent_at timestamptz;
BEGIN
  -- Get the current user ID
  current_user_id := uid();
  
  -- Check if user is authenticated
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  -- Verify user is a participant in the conversation
  IF NOT EXISTS (
    SELECT 1 
    FROM conversation_participants cp
    WHERE cp.conversation_id = send_message.conversation_id 
    AND cp.user_id = current_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a participant in this conversation';
  END IF;
  
  -- Validate content
  IF content IS NULL OR TRIM(content) = '' THEN
    RAISE EXCEPTION 'Message content cannot be empty';
  END IF;
  
  IF LENGTH(content) > 2000 THEN
    RAISE EXCEPTION 'Message content too long (max 2000 characters)';
  END IF;
  
  -- Insert the message
  INSERT INTO messages (conversation_id, sender_id, content, created_at)
  VALUES (send_message.conversation_id, current_user_id, content, NOW())
  RETURNING id, created_at INTO message_id, sent_at;
  
  -- Update conversation's last message and timestamp
  UPDATE conversations c
  SET 
    last_message = content,
    last_message_time = sent_at,
    updated_at = sent_at
  WHERE c.id = send_message.conversation_id;
  
  -- Return the message details
  RETURN json_build_object(
    'message_id', message_id,
    'sent_at', sent_at
  );
END;
$$;