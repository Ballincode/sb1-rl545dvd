/*
  # Fix ambiguous column reference in get_user_conversations function

  1. Database Functions
    - Drop and recreate `get_user_conversations` function
    - Fix ambiguous `conversation_id` column references by using proper table aliases
    - Ensure all column references are explicitly qualified

  2. Changes Made
    - Use `c.id` instead of ambiguous `conversation_id` 
    - Use `cp.conversation_id` for participant table references
    - Use `m.conversation_id` for message table references
    - Maintain all existing functionality and security
*/

-- Drop the existing function
DROP FUNCTION IF EXISTS get_user_conversations(integer, integer);

-- Recreate the function with fixed column references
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
  other_user_sport text,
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
    COALESCE(latest_msg.content, '') as last_message,
    COALESCE(latest_msg.created_at, c.created_at) as last_message_time,
    other_user.id as other_user_id,
    other_user.name as other_user_name,
    other_user.avatar_url as other_user_avatar,
    COALESCE(
      CASE 
        WHEN array_length(other_user.sports, 1) > 0 
        THEN other_user.sports[1] 
        ELSE '' 
      END, 
      ''
    ) as other_user_sport,
    COALESCE(other_user.verified, false) as other_user_verified,
    COALESCE(unread_msgs.unread_count, 0) as unread_count,
    COALESCE(current_participant.last_read_time, c.created_at) as last_read_time,
    false as is_online -- Placeholder for online status
  FROM conversations c
  INNER JOIN conversation_participants current_participant 
    ON c.id = current_participant.conversation_id 
    AND current_participant.user_id = auth.uid()
  INNER JOIN conversation_participants other_participant 
    ON c.id = other_participant.conversation_id 
    AND other_participant.user_id != auth.uid()
  INNER JOIN profiles other_user 
    ON other_participant.user_id = other_user.id
  LEFT JOIN LATERAL (
    SELECT m.content, m.created_at
    FROM messages m
    WHERE m.conversation_id = c.id
    ORDER BY m.created_at DESC
    LIMIT 1
  ) latest_msg ON true
  LEFT JOIN LATERAL (
    SELECT COUNT(*) as unread_count
    FROM messages m
    WHERE m.conversation_id = c.id
      AND m.sender_id != auth.uid()
      AND (m.created_at > current_participant.last_read_time OR current_participant.last_read_time IS NULL)
  ) unread_msgs ON true
  ORDER BY COALESCE(latest_msg.created_at, c.created_at) DESC
  LIMIT limit_count
  OFFSET offset_count;
END;
$$;