/*
  # Fix ambiguous column references in RPC functions

  1. Database Functions
    - Fix ambiguous created_at references in get_user_conversations
    - Fix ambiguous created_at references in get_conversation_messages
    - Add proper table aliases to avoid column conflicts

  2. Security
    - Maintain existing RLS policies
    - Preserve authentication checks
*/

-- Drop existing functions to recreate them with fixes
DROP FUNCTION IF EXISTS get_user_conversations(integer, integer);
DROP FUNCTION IF EXISTS get_conversation_messages(uuid, integer, integer);

-- Create fixed get_user_conversations function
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
        ELSE other_user.position 
      END, 
      'N/A'
    ) as other_user_sport,
    COALESCE(other_user.verified, false) as other_user_verified,
    COALESCE(unread_msgs.count, 0) as unread_count,
    COALESCE(cp.last_read_time, c.created_at) as last_read_time,
    false as is_online -- Placeholder for online status
  FROM conversations c
  INNER JOIN conversation_participants cp ON c.id = cp.conversation_id
  INNER JOIN conversation_participants other_cp ON c.id = other_cp.conversation_id 
    AND other_cp.user_id != auth.uid()
  INNER JOIN profiles other_user ON other_cp.user_id = other_user.id
  LEFT JOIN LATERAL (
    SELECT m.content, m.created_at
    FROM messages m
    WHERE m.conversation_id = c.id
    ORDER BY m.created_at DESC
    LIMIT 1
  ) latest_msg ON true
  LEFT JOIN LATERAL (
    SELECT COUNT(*) as count
    FROM messages m
    WHERE m.conversation_id = c.id
      AND m.sender_id != auth.uid()
      AND (m.created_at > cp.last_read_time OR cp.last_read_time IS NULL)
  ) unread_msgs ON true
  WHERE cp.user_id = auth.uid()
  ORDER BY COALESCE(latest_msg.created_at, c.created_at) DESC
  LIMIT limit_count
  OFFSET offset_count;
END;
$$;

-- Create fixed get_conversation_messages function
CREATE OR REPLACE FUNCTION get_conversation_messages(
  conversation_uuid uuid,
  limit_count integer DEFAULT 50,
  offset_count integer DEFAULT 0
)
RETURNS TABLE (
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
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Check if user is participant in this conversation
  IF NOT EXISTS (
    SELECT 1 FROM conversation_participants 
    WHERE conversation_id = conversation_uuid AND user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Access denied to this conversation';
  END IF;

  RETURN QUERY
  SELECT 
    m.id,
    m.sender_id,
    p.name as sender_name,
    p.avatar_url as sender_avatar,
    COALESCE(p.verified, false) as sender_verified,
    m.content,
    m.created_at,
    m.is_read,
    m.read_at,
    (m.sender_id = auth.uid()) as is_current_user
  FROM messages m
  INNER JOIN profiles p ON m.sender_id = p.id
  WHERE m.conversation_id = conversation_uuid
  ORDER BY m.created_at ASC
  LIMIT limit_count
  OFFSET offset_count;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION get_user_conversations(integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION get_conversation_messages(uuid, integer, integer) TO authenticated;