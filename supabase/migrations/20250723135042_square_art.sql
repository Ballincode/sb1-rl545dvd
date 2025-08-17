/*
  # Add messaging system functions

  1. New Tables
    - `conversations` - Chat conversations between users
    - `conversation_participants` - Users participating in conversations
    - `messages` - Individual messages in conversations

  2. Functions
    - `get_unread_message_count(user_uuid)` - Get count of unread messages for user
    - `create_conversation(other_user_id)` - Create new conversation
    - `get_conversation_between_users(other_user_id)` - Find existing conversation
    - `get_user_conversations(limit_count, offset_count)` - Get user's conversations
    - `get_conversation_messages(conversation_uuid, limit_count, offset_count)` - Get messages
    - `send_message(conversation_uuid, message_content)` - Send a message
    - `mark_message_read(message_uuid)` - Mark message as read
    - `mark_conversation_read(conversation_uuid)` - Mark all messages in conversation as read
    - `get_conversation_unread_status(conversation_uuid)` - Check if conversation has unread messages

  3. Security
    - Enable RLS on all tables
    - Add policies for authenticated users
*/

-- Create conversations table
CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  last_message_id uuid,
  last_message_time timestamptz DEFAULT now()
);

ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

-- Create conversation_participants table
CREATE TABLE IF NOT EXISTS conversation_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  joined_at timestamptz DEFAULT now(),
  last_read_time timestamptz DEFAULT now(),
  UNIQUE(conversation_id, user_id)
);

ALTER TABLE conversation_participants ENABLE ROW LEVEL SECURITY;

-- Create messages table
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz DEFAULT now(),
  is_read boolean DEFAULT false,
  read_at timestamptz
);

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_conversation_participants_user_id ON conversation_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_conversation_participants_conversation_id ON conversation_participants(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at DESC);

-- RLS Policies for conversations
CREATE POLICY "Users can view conversations they participate in"
  ON conversations
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM conversation_participants 
      WHERE conversation_participants.conversation_id = conversations.id 
      AND conversation_participants.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update conversations they participate in"
  ON conversations
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM conversation_participants 
      WHERE conversation_participants.conversation_id = conversations.id 
      AND conversation_participants.user_id = auth.uid()
    )
  );

-- RLS Policies for conversation_participants
CREATE POLICY "Users can view their own participation"
  ON conversation_participants
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own participation"
  ON conversation_participants
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own participation"
  ON conversation_participants
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid());

-- RLS Policies for messages
CREATE POLICY "Users can view messages in their conversations"
  ON messages
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM conversation_participants 
      WHERE conversation_participants.conversation_id = messages.conversation_id 
      AND conversation_participants.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert messages in their conversations"
  ON messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM conversation_participants 
      WHERE conversation_participants.conversation_id = messages.conversation_id 
      AND conversation_participants.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update their own messages"
  ON messages
  FOR UPDATE
  TO authenticated
  USING (sender_id = auth.uid());

-- Function to get unread message count for a user
CREATE OR REPLACE FUNCTION get_unread_message_count(user_uuid uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  unread_count integer;
BEGIN
  SELECT COUNT(*)::integer INTO unread_count
  FROM messages m
  JOIN conversation_participants cp ON m.conversation_id = cp.conversation_id
  WHERE cp.user_id = user_uuid
    AND m.sender_id != user_uuid
    AND m.created_at > cp.last_read_time;
  
  RETURN COALESCE(unread_count, 0);
END;
$$;

-- Function to create a conversation between two users
CREATE OR REPLACE FUNCTION create_conversation(other_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id uuid;
  conversation_id uuid;
  existing_conversation_id uuid;
BEGIN
  current_user_id := auth.uid();
  
  -- Check if conversation already exists
  SELECT c.id INTO existing_conversation_id
  FROM conversations c
  JOIN conversation_participants cp1 ON c.id = cp1.conversation_id
  JOIN conversation_participants cp2 ON c.id = cp2.conversation_id
  WHERE cp1.user_id = current_user_id 
    AND cp2.user_id = other_user_id
    AND cp1.user_id != cp2.user_id;
  
  IF existing_conversation_id IS NOT NULL THEN
    RETURN existing_conversation_id;
  END IF;
  
  -- Create new conversation
  INSERT INTO conversations DEFAULT VALUES RETURNING id INTO conversation_id;
  
  -- Add both users as participants
  INSERT INTO conversation_participants (conversation_id, user_id) VALUES
    (conversation_id, current_user_id),
    (conversation_id, other_user_id);
  
  RETURN conversation_id;
END;
$$;

-- Function to get conversation between two users
CREATE OR REPLACE FUNCTION get_conversation_between_users(other_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id uuid;
  conversation_id uuid;
BEGIN
  current_user_id := auth.uid();
  
  SELECT c.id INTO conversation_id
  FROM conversations c
  JOIN conversation_participants cp1 ON c.id = cp1.conversation_id
  JOIN conversation_participants cp2 ON c.id = cp2.conversation_id
  WHERE cp1.user_id = current_user_id 
    AND cp2.user_id = other_user_id
    AND cp1.user_id != cp2.user_id;
  
  RETURN conversation_id;
END;
$$;

-- Function to get user conversations
CREATE OR REPLACE FUNCTION get_user_conversations(limit_count integer DEFAULT 50, offset_count integer DEFAULT 0)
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
  unread_count integer,
  last_read_time timestamptz,
  is_online boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id uuid;
BEGIN
  current_user_id := auth.uid();
  
  RETURN QUERY
  SELECT 
    c.id as conversation_id,
    c.created_at,
    c.updated_at,
    COALESCE(last_msg.content, '') as last_message,
    COALESCE(last_msg.created_at, c.created_at) as last_message_time,
    other_user.id as other_user_id,
    other_user.name as other_user_name,
    COALESCE(other_user.avatar_url, '') as other_user_avatar,
    COALESCE(other_user.sport, '') as other_user_sport,
    COALESCE(other_user.verified, false) as other_user_verified,
    COALESCE(unread_msgs.count, 0)::integer as unread_count,
    cp_current.last_read_time,
    false as is_online -- Placeholder for online status
  FROM conversations c
  JOIN conversation_participants cp_current ON c.id = cp_current.conversation_id AND cp_current.user_id = current_user_id
  JOIN conversation_participants cp_other ON c.id = cp_other.conversation_id AND cp_other.user_id != current_user_id
  JOIN profiles other_user ON cp_other.user_id = other_user.id
  LEFT JOIN LATERAL (
    SELECT content, created_at
    FROM messages
    WHERE conversation_id = c.id
    ORDER BY created_at DESC
    LIMIT 1
  ) last_msg ON true
  LEFT JOIN LATERAL (
    SELECT COUNT(*)::integer as count
    FROM messages
    WHERE conversation_id = c.id
      AND sender_id != current_user_id
      AND created_at > cp_current.last_read_time
  ) unread_msgs ON true
  ORDER BY COALESCE(last_msg.created_at, c.created_at) DESC
  LIMIT limit_count OFFSET offset_count;
END;
$$;

-- Function to get conversation messages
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
DECLARE
  current_user_id uuid;
BEGIN
  current_user_id := auth.uid();
  
  RETURN QUERY
  SELECT 
    m.id,
    m.sender_id,
    p.name as sender_name,
    COALESCE(p.avatar_url, '') as sender_avatar,
    COALESCE(p.verified, false) as sender_verified,
    m.content,
    m.created_at,
    m.is_read,
    m.read_at,
    (m.sender_id = current_user_id) as is_current_user
  FROM messages m
  JOIN profiles p ON m.sender_id = p.id
  WHERE m.conversation_id = conversation_uuid
  ORDER BY m.created_at DESC
  LIMIT limit_count OFFSET offset_count;
END;
$$;

-- Function to send a message
CREATE OR REPLACE FUNCTION send_message(
  conversation_uuid uuid,
  message_content text
)
RETURNS TABLE (
  message_id uuid,
  sent_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id uuid;
  new_message_id uuid;
  sent_timestamp timestamptz;
BEGIN
  current_user_id := auth.uid();
  sent_timestamp := now();
  
  -- Insert the message
  INSERT INTO messages (conversation_id, sender_id, content, created_at)
  VALUES (conversation_uuid, current_user_id, message_content, sent_timestamp)
  RETURNING id INTO new_message_id;
  
  -- Update conversation last message info
  UPDATE conversations 
  SET last_message_id = new_message_id, 
      last_message_time = sent_timestamp,
      updated_at = sent_timestamp
  WHERE id = conversation_uuid;
  
  RETURN QUERY SELECT new_message_id, sent_timestamp;
END;
$$;

-- Function to mark a message as read
CREATE OR REPLACE FUNCTION mark_message_read(message_uuid uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id uuid;
  message_sender_id uuid;
BEGIN
  current_user_id := auth.uid();
  
  -- Get the sender of the message
  SELECT sender_id INTO message_sender_id
  FROM messages
  WHERE id = message_uuid;
  
  -- Only mark as read if the current user is not the sender
  IF message_sender_id != current_user_id THEN
    UPDATE messages 
    SET is_read = true, read_at = now()
    WHERE id = message_uuid;
    
    RETURN true;
  END IF;
  
  RETURN false;
END;
$$;

-- Function to mark all messages in a conversation as read
CREATE OR REPLACE FUNCTION mark_conversation_read(conversation_uuid uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id uuid;
  marked_count integer;
BEGIN
  current_user_id := auth.uid();
  
  -- Update last read time for the user in this conversation
  UPDATE conversation_participants
  SET last_read_time = now()
  WHERE conversation_id = conversation_uuid AND user_id = current_user_id;
  
  -- Mark unread messages as read
  UPDATE messages 
  SET is_read = true, read_at = now()
  WHERE conversation_id = conversation_uuid 
    AND sender_id != current_user_id 
    AND is_read = false;
  
  GET DIAGNOSTICS marked_count = ROW_COUNT;
  
  RETURN marked_count;
END;
$$;

-- Function to get conversation unread status
CREATE OR REPLACE FUNCTION get_conversation_unread_status(conversation_uuid uuid)
RETURNS TABLE (
  has_unread boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id uuid;
  unread_count integer;
BEGIN
  current_user_id := auth.uid();
  
  SELECT COUNT(*) INTO unread_count
  FROM messages m
  JOIN conversation_participants cp ON m.conversation_id = cp.conversation_id
  WHERE m.conversation_id = conversation_uuid
    AND cp.user_id = current_user_id
    AND m.sender_id != current_user_id
    AND m.created_at > cp.last_read_time;
  
  RETURN QUERY SELECT (unread_count > 0);
END;
$$;