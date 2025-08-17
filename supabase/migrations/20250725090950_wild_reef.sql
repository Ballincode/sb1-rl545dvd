/*
  # Fix conversations to return account type instead of sport

  1. Updates
    - Update get_user_conversations function to return position instead of sport
    - This will show account type (Athlete, Coach, etc.) instead of sport name in messages

  2. Changes
    - Modified the function to select position from profiles table
    - Updated return type to include other_user_position instead of other_user_sport
*/

-- Drop and recreate the get_user_conversations function to return position instead of sport
DROP FUNCTION IF EXISTS get_user_conversations(integer, integer);

CREATE OR REPLACE FUNCTION get_user_conversations(
  limit_count integer DEFAULT 50,
  offset_count integer DEFAULT 0
)
RETURNS TABLE (
  conversation_id uuid,
  created_at timestamptz,
  updated_at timestamptz,
  last_message text,
  last_message_time timestamptz,
  other_user_id uuid,
  other_user_name text,
  other_user_avatar text,
  other_user_position text,
  other_user_verified boolean,
  unread_count bigint,
  last_read_time timestamptz,
  is_online boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    c.id as conversation_id,
    c.created_at,
    c.updated_at,
    COALESCE(m.content, 'No messages yet') as last_message,
    COALESCE(m.created_at, c.created_at) as last_message_time,
    other_user.id as other_user_id,
    other_user.name as other_user_name,
    other_user.avatar_url as other_user_avatar,
    COALESCE(other_user.position, 'User') as other_user_position,
    COALESCE(other_user.verified, false) as other_user_verified,
    COALESCE(unread_messages.count, 0) as unread_count,
    COALESCE(cp.last_read_time, c.created_at) as last_read_time,
    false as is_online -- Placeholder for online status
  FROM conversations c
  INNER JOIN conversation_participants cp ON c.id = cp.conversation_id
  INNER JOIN conversation_participants other_cp ON c.id = other_cp.conversation_id 
    AND other_cp.user_id != auth.uid()
  INNER JOIN profiles other_user ON other_cp.user_id = other_user.id
  LEFT JOIN messages m ON c.last_message_id = m.id
  LEFT JOIN (
    SELECT 
      conversation_id,
      COUNT(*) as count
    FROM messages 
    WHERE sender_id != auth.uid() 
      AND is_read = false
    GROUP BY conversation_id
  ) unread_messages ON c.id = unread_messages.conversation_id
  WHERE cp.user_id = auth.uid()
  ORDER BY COALESCE(m.created_at, c.created_at) DESC
  LIMIT limit_count
  OFFSET offset_count;
END;
$$;