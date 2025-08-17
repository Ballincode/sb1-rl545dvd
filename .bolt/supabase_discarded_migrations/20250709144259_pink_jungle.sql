/*
  # Fix Conversation Unread Status Function

  1. Fixes
    - Add missing function to check if a conversation has unread messages
    - Ensure proper error handling for conversation status checks
    - Fix parameter naming to avoid ambiguity
    
  2. Changes
    - Create check_conversation_unread function with proper error handling
    - Return boolean value for simple UI integration
    - Ensure proper security and access control
*/

-- Function to check if a conversation has unread messages for the current user
CREATE OR REPLACE FUNCTION check_conversation_unread(
  conversation_uuid uuid
)
RETURNS boolean AS $$
DECLARE
  current_user_id uuid;
  last_read_time timestamptz;
  latest_other_message_time timestamptz;
  has_unread boolean;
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
  
  -- Get the user's last read time for this conversation
  SELECT cp.last_read_time INTO last_read_time
  FROM conversation_participants cp
  WHERE cp.conversation_id = conversation_uuid
  AND cp.user_id = current_user_id;
  
  -- Get the latest message time from other participants
  SELECT MAX(m.created_at) INTO latest_other_message_time
  FROM messages m
  WHERE m.conversation_id = conversation_uuid
  AND m.sender_id != current_user_id;
  
  -- Determine if there are unread messages
  has_unread := false;
  
  IF latest_other_message_time IS NOT NULL AND (
     last_read_time IS NULL OR latest_other_message_time > last_read_time
  ) THEN
    has_unread := true;
  END IF;
  
  RETURN has_unread;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION check_conversation_unread(uuid) TO authenticated;