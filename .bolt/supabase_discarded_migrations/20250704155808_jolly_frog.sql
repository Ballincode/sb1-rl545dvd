/*
  # Create send_message RPC function

  1. New Functions
    - `send_message` - Sends a message in a conversation and returns message details
    - `create_conversation` - Creates a new conversation between users
    - `get_conversation_between_users` - Gets existing conversation between two users
    - `get_user_conversations` - Gets all conversations for the current user
    - `get_conversation_messages` - Gets messages for a specific conversation
    - `mark_message_read` - Marks a specific message as read
    - `mark_conversation_read` - Marks all messages in a conversation as read
    - `get_unread_message_count` - Gets count of unread messages for current user

  2. Security
    - All functions use `auth.uid()` to get current authenticated user
    - Proper validation and error handling included
    - RLS policies enforced through function logic
*/

-- Function to send a message in a conversation
CREATE OR REPLACE FUNCTION send_message(
  conversation_id UUID,
  content TEXT
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id UUID;
  message_id UUID;
  sent_at TIMESTAMPTZ;
  is_participant BOOLEAN;
BEGIN
  -- Get current authenticated user
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  -- Validate content
  IF content IS NULL OR TRIM(content) = '' THEN
    RAISE EXCEPTION 'Message content cannot be empty';
  END IF;
  
  IF LENGTH(content) > 2000 THEN
    RAISE EXCEPTION 'Message content too long (max 2000 characters)';
  END IF;
  
  -- Check if user is a participant in the conversation
  SELECT EXISTS(
    SELECT 1 FROM conversation_participants 
    WHERE conversation_participants.conversation_id = send_message.conversation_id 
    AND user_id = current_user_id
  ) INTO is_participant;
  
  IF NOT is_participant THEN
    RAISE EXCEPTION 'User is not a participant in this conversation';
  END IF;
  
  -- Insert the message
  INSERT INTO messages (conversation_id, sender_id, content)
  VALUES (send_message.conversation_id, current_user_id, content)
  RETURNING id, created_at INTO message_id, sent_at;
  
  -- Return the message details
  RETURN json_build_object(
    'message_id', message_id,
    'sent_at', sent_at
  );
END;
$$;

-- Function to create a conversation between users
CREATE OR REPLACE FUNCTION create_conversation(
  other_user_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id UUID;
  conversation_id UUID;
  existing_conversation_id UUID;
BEGIN
  -- Get current authenticated user
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  IF current_user_id = other_user_id THEN
    RAISE EXCEPTION 'Cannot create conversation with yourself';
  END IF;
  
  -- Check if conversation already exists
  SELECT get_conversation_between_users(other_user_id) INTO existing_conversation_id;
  
  IF existing_conversation_id IS NOT NULL THEN
    RETURN existing_conversation_id;
  END IF;
  
  -- Create new conversation
  INSERT INTO conversations DEFAULT VALUES
  RETURNING id INTO conversation_id;
  
  -- Add both users as participants
  INSERT INTO conversation_participants (conversation_id, user_id)
  VALUES 
    (conversation_id, current_user_id),
    (conversation_id, other_user_id);
  
  RETURN conversation_id;
END;
$$;

-- Function to get conversation between two users
CREATE OR REPLACE FUNCTION get_conversation_between_users(
  other_user_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id UUID;
  conversation_id UUID;
BEGIN
  -- Get current authenticated user
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  -- Find conversation where both users are participants
  SELECT c.id INTO conversation_id
  FROM conversations c
  WHERE EXISTS (
    SELECT 1 FROM conversation_participants cp1 
    WHERE cp1.conversation_id = c.id AND cp1.user_id = current_user_id
  )
  AND EXISTS (
    SELECT 1 FROM conversation_participants cp2 
    WHERE cp2.conversation_id = c.id AND cp2.user_id = other_user_id
  )
  AND (
    SELECT COUNT(*) FROM conversation_participants cp 
    WHERE cp.conversation_id = c.id
  ) = 2
  LIMIT 1;
  
  RETURN conversation_id;
END;
$$;

-- Function to get user conversations
CREATE OR REPLACE FUNCTION get_user_conversations(
  limit_count INTEGER DEFAULT 50,
  offset_count INTEGER DEFAULT 0
)
RETURNS TABLE(
  conversation_id UUID,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  last_message TEXT,
  last_message_time TIMESTAMPTZ,
  other_user_id UUID,
  other_user_name TEXT,
  other_user_avatar TEXT,
  other_user_sport TEXT,
  other_user_verified BOOLEAN,
  unread_count BIGINT,
  last_read_time TIMESTAMPTZ,
  is_online BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id UUID;
BEGIN
  -- Get current authenticated user
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  RETURN QUERY
  SELECT 
    c.id as conversation_id,
    c.created_at,
    c.updated_at,
    c.last_message,
    c.last_message_time,
    other_user.id as other_user_id,
    other_user.name as other_user_name,
    other_user.avatar_url as other_user_avatar,
    other_user.sport as other_user_sport,
    other_user.verified as other_user_verified,
    COALESCE(unread_messages.count, 0) as unread_count,
    my_participation.last_read_time,
    FALSE as is_online -- Placeholder for online status
  FROM conversations c
  INNER JOIN conversation_participants my_participation 
    ON c.id = my_participation.conversation_id 
    AND my_participation.user_id = current_user_id
  INNER JOIN conversation_participants other_participation 
    ON c.id = other_participation.conversation_id 
    AND other_participation.user_id != current_user_id
  INNER JOIN profiles other_user 
    ON other_participation.user_id = other_user.id
  LEFT JOIN (
    SELECT 
      m.conversation_id,
      COUNT(*) as count
    FROM messages m
    INNER JOIN conversation_participants cp 
      ON m.conversation_id = cp.conversation_id 
      AND cp.user_id = current_user_id
    WHERE m.sender_id != current_user_id
    AND (m.created_at > cp.last_read_time OR cp.last_read_time IS NULL)
    GROUP BY m.conversation_id
  ) unread_messages ON c.id = unread_messages.conversation_id
  ORDER BY c.last_message_time DESC NULLS LAST
  LIMIT limit_count OFFSET offset_count;
END;
$$;

-- Function to get conversation messages
CREATE OR REPLACE FUNCTION get_conversation_messages(
  conversation_uuid UUID,
  limit_count INTEGER DEFAULT 50,
  offset_count INTEGER DEFAULT 0
)
RETURNS TABLE(
  id UUID,
  sender_id UUID,
  sender_name TEXT,
  sender_avatar TEXT,
  sender_verified BOOLEAN,
  content TEXT,
  created_at TIMESTAMPTZ,
  is_read BOOLEAN,
  read_at TIMESTAMPTZ,
  is_current_user BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id UUID;
  is_participant BOOLEAN;
BEGIN
  -- Get current authenticated user
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  -- Check if user is a participant in the conversation
  SELECT EXISTS(
    SELECT 1 FROM conversation_participants 
    WHERE conversation_participants.conversation_id = conversation_uuid 
    AND user_id = current_user_id
  ) INTO is_participant;
  
  IF NOT is_participant THEN
    RAISE EXCEPTION 'User is not a participant in this conversation';
  END IF;
  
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
    (m.sender_id = current_user_id) as is_current_user
  FROM messages m
  INNER JOIN profiles p ON m.sender_id = p.id
  WHERE m.conversation_id = conversation_uuid
  ORDER BY m.created_at DESC
  LIMIT limit_count OFFSET offset_count;
END;
$$;

-- Function to mark a message as read
CREATE OR REPLACE FUNCTION mark_message_read(
  message_uuid UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id UUID;
  message_conversation_id UUID;
  is_participant BOOLEAN;
BEGIN
  -- Get current authenticated user
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  -- Get the conversation ID for this message
  SELECT conversation_id INTO message_conversation_id
  FROM messages 
  WHERE id = message_uuid;
  
  IF message_conversation_id IS NULL THEN
    RAISE EXCEPTION 'Message not found';
  END IF;
  
  -- Check if user is a participant in the conversation
  SELECT EXISTS(
    SELECT 1 FROM conversation_participants 
    WHERE conversation_id = message_conversation_id 
    AND user_id = current_user_id
  ) INTO is_participant;
  
  IF NOT is_participant THEN
    RAISE EXCEPTION 'User is not a participant in this conversation';
  END IF;
  
  -- Update the message
  UPDATE messages 
  SET is_read = TRUE, read_at = NOW()
  WHERE id = message_uuid 
  AND sender_id != current_user_id; -- Don't mark own messages as read
  
  RETURN TRUE;
END;
$$;

-- Function to mark all messages in a conversation as read
CREATE OR REPLACE FUNCTION mark_conversation_read(
  conversation_uuid UUID
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id UUID;
  is_participant BOOLEAN;
  updated_count INTEGER;
BEGIN
  -- Get current authenticated user
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  -- Check if user is a participant in the conversation
  SELECT EXISTS(
    SELECT 1 FROM conversation_participants 
    WHERE conversation_id = conversation_uuid 
    AND user_id = current_user_id
  ) INTO is_participant;
  
  IF NOT is_participant THEN
    RAISE EXCEPTION 'User is not a participant in this conversation';
  END IF;
  
  -- Update the participant's last read time
  UPDATE conversation_participants 
  SET last_read_time = NOW()
  WHERE conversation_id = conversation_uuid 
  AND user_id = current_user_id;
  
  -- Update unread messages
  UPDATE messages 
  SET is_read = TRUE, read_at = NOW()
  WHERE conversation_id = conversation_uuid 
  AND sender_id != current_user_id 
  AND is_read = FALSE;
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  
  RETURN updated_count;
END;
$$;

-- Function to get unread message count
CREATE OR REPLACE FUNCTION get_unread_message_count()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id UUID;
  unread_count INTEGER;
BEGIN
  -- Get current authenticated user
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  SELECT COUNT(*)::INTEGER INTO unread_count
  FROM messages m
  INNER JOIN conversation_participants cp 
    ON m.conversation_id = cp.conversation_id 
    AND cp.user_id = current_user_id
  WHERE m.sender_id != current_user_id
  AND (m.created_at > cp.last_read_time OR cp.last_read_time IS NULL);
  
  RETURN COALESCE(unread_count, 0);
END;
$$;