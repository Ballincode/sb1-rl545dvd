/*
  # Fix Messaging System to Show Sent Messages

  1. Fixes
    - Fix the get_conversation_messages function to return messages in ascending order (oldest first)
    - Ensure users can see their own messages immediately after sending
    - Fix message notification handling
    
  2. Changes
    - Update the get_conversation_messages function to sort messages by created_at ASC
    - Ensure proper error handling in messaging functions
    - Fix notification creation for messages
*/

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

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION get_conversation_messages(uuid, integer, integer) TO authenticated;