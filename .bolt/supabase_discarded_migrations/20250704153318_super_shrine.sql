/*
  # Add Messaging System

  1. New Tables
    - `conversations`
      - `id` (uuid, primary key)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)
      - `last_message` (text)
      - `last_message_time` (timestamp)
    
    - `conversation_participants`
      - `id` (uuid, primary key)
      - `conversation_id` (uuid, references conversations.id)
      - `user_id` (uuid, references profiles.id)
      - `joined_at` (timestamp)
      - `last_read_time` (timestamp)
      - Unique constraint on (conversation_id, user_id)
    
    - `messages`
      - `id` (uuid, primary key)
      - `conversation_id` (uuid, references conversations.id)
      - `sender_id` (uuid, references profiles.id)
      - `content` (text)
      - `created_at` (timestamp)
      - `is_read` (boolean)
      - `read_at` (timestamp)

  2. Database Functions
    - `create_conversation` - Create a new conversation between users
    - `send_message` - Send a message in a conversation
    - `get_user_conversations` - Get all conversations for a user
    - `get_conversation_messages` - Get messages for a conversation
    - `mark_message_read` - Mark a message as read
    - `mark_conversation_read` - Mark all messages in a conversation as read

  3. Security
    - Enable RLS on all tables
    - Users can only see conversations they're part of
    - Users can only send messages to conversations they're part of
    - Users can only mark messages as read in conversations they're part of

  4. Triggers
    - Update conversation last_message and last_message_time when a new message is sent
    - Create notification when a new message is received
*/

-- Create conversations table
CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  last_message text,
  last_message_time timestamptz DEFAULT now()
);

-- Create conversation_participants table
CREATE TABLE IF NOT EXISTS conversation_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid REFERENCES conversations(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  joined_at timestamptz DEFAULT now(),
  last_read_time timestamptz DEFAULT now(),
  UNIQUE(conversation_id, user_id)
);

-- Create messages table
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid REFERENCES conversations(id) ON DELETE CASCADE NOT NULL,
  sender_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  content text NOT NULL CHECK (length(trim(content)) > 0 AND length(content) <= 2000),
  created_at timestamptz DEFAULT now(),
  is_read boolean DEFAULT false,
  read_at timestamptz
);

-- Enable Row Level Security
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS conversations_updated_at_idx ON conversations(updated_at DESC);
CREATE INDEX IF NOT EXISTS conversation_participants_user_id_idx ON conversation_participants(user_id);
CREATE INDEX IF NOT EXISTS conversation_participants_conversation_id_idx ON conversation_participants(conversation_id);
CREATE INDEX IF NOT EXISTS messages_conversation_id_idx ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS messages_sender_id_idx ON messages(sender_id);
CREATE INDEX IF NOT EXISTS messages_created_at_idx ON messages(created_at);
CREATE INDEX IF NOT EXISTS messages_conversation_id_created_at_idx ON messages(conversation_id, created_at DESC);

-- RLS Policies for conversations
CREATE POLICY "Users can view conversations they're part of"
  ON conversations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM conversation_participants
      WHERE conversation_id = conversations.id
      AND user_id = auth.uid()
    )
  );

-- RLS Policies for conversation_participants
CREATE POLICY "Users can view conversation participants they're part of"
  ON conversation_participants FOR SELECT
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM conversation_participants cp
      WHERE cp.conversation_id = conversation_participants.conversation_id
      AND cp.user_id = auth.uid()
    )
  );

-- RLS Policies for messages
CREATE POLICY "Users can view messages in conversations they're part of"
  ON messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM conversation_participants
      WHERE conversation_id = messages.conversation_id
      AND user_id = auth.uid()
    )
  );

CREATE POLICY "Users can send messages to conversations they're part of"
  ON messages FOR INSERT
  WITH CHECK (
    sender_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM conversation_participants
      WHERE conversation_id = messages.conversation_id
      AND user_id = auth.uid()
    )
  );

-- Function to create a conversation between users
CREATE OR REPLACE FUNCTION create_conversation(other_user_id uuid)
RETURNS uuid AS $$
DECLARE
  current_user_id uuid;
  new_conversation_id uuid;
  existing_conversation_id uuid;
BEGIN
  -- Get current user ID
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  -- Check if conversation already exists between these users
  SELECT c.id INTO existing_conversation_id
  FROM conversations c
  JOIN conversation_participants cp1 ON c.id = cp1.conversation_id AND cp1.user_id = current_user_id
  JOIN conversation_participants cp2 ON c.id = cp2.conversation_id AND cp2.user_id = other_user_id
  WHERE 
    -- Ensure it's a direct conversation (only 2 participants)
    (SELECT COUNT(*) FROM conversation_participants cp WHERE cp.conversation_id = c.id) = 2
  LIMIT 1;
  
  -- If conversation exists, return it
  IF existing_conversation_id IS NOT NULL THEN
    RETURN existing_conversation_id;
  END IF;
  
  -- Check if users are connected (mutual connection)
  IF NOT EXISTS (
    SELECT 1 FROM connections c1
    WHERE c1.follower_id = current_user_id AND c1.following_id = other_user_id
      AND EXISTS (
        SELECT 1 FROM connections c2
        WHERE c2.follower_id = other_user_id AND c2.following_id = current_user_id
      )
  ) THEN
    RAISE EXCEPTION 'Users must be connected to start a conversation';
  END IF;
  
  -- Create new conversation
  INSERT INTO conversations (created_at, updated_at)
  VALUES (now(), now())
  RETURNING id INTO new_conversation_id;
  
  -- Add participants
  INSERT INTO conversation_participants (conversation_id, user_id)
  VALUES 
    (new_conversation_id, current_user_id),
    (new_conversation_id, other_user_id);
  
  RETURN new_conversation_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to send a message
CREATE OR REPLACE FUNCTION send_message(conversation_id uuid, content text)
RETURNS TABLE(
  message_id uuid,
  sent_at timestamptz
) AS $$
DECLARE
  current_user_id uuid;
  new_message_id uuid;
  message_time timestamptz;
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
  IF content IS NULL OR trim(content) = '' THEN
    RAISE EXCEPTION 'Message content cannot be empty';
  END IF;
  
  IF length(content) > 2000 THEN
    RAISE EXCEPTION 'Message content too long (max 2000 characters)';
  END IF;
  
  -- Check if user is part of the conversation
  IF NOT EXISTS (
    SELECT 1 FROM conversation_participants
    WHERE conversation_id = conversation_id
    AND user_id = current_user_id
  ) THEN
    RAISE EXCEPTION 'User is not part of this conversation';
  END IF;
  
  -- Insert message
  INSERT INTO messages (conversation_id, sender_id, content, created_at)
  VALUES (conversation_id, current_user_id, content, now())
  RETURNING id, created_at INTO new_message_id, message_time;
  
  -- Update conversation last message and time
  UPDATE conversations
  SET last_message = content,
      last_message_time = message_time,
      updated_at = message_time
  WHERE id = conversation_id;
  
  -- Get recipient ID for notification
  SELECT cp.user_id INTO recipient_id
  FROM conversation_participants cp
  WHERE cp.conversation_id = conversation_id
  AND cp.user_id != current_user_id
  LIMIT 1;
  
  -- Get sender name for notification
  SELECT p.name INTO sender_name
  FROM profiles p
  WHERE p.id = current_user_id;
  
  -- Create message preview (first 30 characters)
  message_preview := LEFT(content, 30);
  IF LENGTH(content) > 30 THEN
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
        conversation_id,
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
  
  RETURN QUERY SELECT new_message_id, message_time;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get user conversations
CREATE OR REPLACE FUNCTION get_user_conversations(limit_count integer DEFAULT 50, offset_count integer DEFAULT 0)
RETURNS TABLE(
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
) AS $$
DECLARE
  current_user_id uuid;
BEGIN
  -- Get current user ID
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  RETURN QUERY
  WITH user_conversations AS (
    SELECT 
      c.id,
      c.created_at,
      c.updated_at,
      c.last_message,
      c.last_message_time,
      cp.last_read_time
    FROM conversations c
    JOIN conversation_participants cp ON c.id = cp.conversation_id
    WHERE cp.user_id = current_user_id
    ORDER BY c.updated_at DESC
    LIMIT limit_count
    OFFSET offset_count
  ),
  other_participants AS (
    SELECT 
      cp.conversation_id,
      cp.user_id,
      p.name,
      p.avatar_url,
      p.sport,
      p.verified
    FROM conversation_participants cp
    JOIN profiles p ON cp.user_id = p.id
    WHERE cp.conversation_id IN (SELECT id FROM user_conversations)
    AND cp.user_id != current_user_id
  ),
  unread_messages AS (
    SELECT 
      m.conversation_id,
      COUNT(*) as count
    FROM messages m
    JOIN user_conversations uc ON m.conversation_id = uc.id
    WHERE m.sender_id != current_user_id
    AND (m.created_at > uc.last_read_time OR m.is_read = false)
    GROUP BY m.conversation_id
  )
  SELECT 
    uc.id,
    uc.created_at,
    uc.updated_at,
    uc.last_message,
    uc.last_message_time,
    op.user_id,
    op.name,
    op.avatar_url,
    op.sport,
    op.verified,
    COALESCE(um.count, 0),
    uc.last_read_time,
    -- Placeholder for online status (would be implemented with presence)
    false as is_online
  FROM user_conversations uc
  LEFT JOIN other_participants op ON uc.id = op.conversation_id
  LEFT JOIN unread_messages um ON uc.id = um.conversation_id
  ORDER BY uc.updated_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get conversation messages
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
    SELECT 1 FROM conversation_participants
    WHERE conversation_id = conversation_uuid
    AND user_id = current_user_id
  ) THEN
    RAISE EXCEPTION 'User is not part of this conversation';
  END IF;
  
  -- Update last read time for current user
  UPDATE conversation_participants
  SET last_read_time = now()
  WHERE conversation_id = conversation_uuid
  AND user_id = current_user_id;
  
  -- Mark messages as read
  UPDATE messages
  SET is_read = true,
      read_at = now()
  WHERE conversation_id = conversation_uuid
  AND sender_id != current_user_id
  AND is_read = false;
  
  RETURN QUERY
  SELECT 
    m.id,
    m.sender_id,
    p.name,
    p.avatar_url,
    p.verified,
    m.content,
    m.created_at,
    m.is_read,
    m.read_at,
    m.sender_id = current_user_id
  FROM messages m
  JOIN profiles p ON m.sender_id = p.id
  WHERE m.conversation_id = conversation_uuid
  ORDER BY m.created_at DESC
  LIMIT limit_count
  OFFSET offset_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to mark a message as read
CREATE OR REPLACE FUNCTION mark_message_read(message_uuid uuid)
RETURNS boolean AS $$
DECLARE
  current_user_id uuid;
  message_conversation_id uuid;
BEGIN
  -- Get current user ID
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  -- Get conversation ID for the message
  SELECT conversation_id INTO message_conversation_id
  FROM messages
  WHERE id = message_uuid;
  
  IF message_conversation_id IS NULL THEN
    RAISE EXCEPTION 'Message not found';
  END IF;
  
  -- Check if user is part of the conversation
  IF NOT EXISTS (
    SELECT 1 FROM conversation_participants
    WHERE conversation_id = message_conversation_id
    AND user_id = current_user_id
  ) THEN
    RAISE EXCEPTION 'User is not part of this conversation';
  END IF;
  
  -- Mark message as read
  UPDATE messages
  SET is_read = true,
      read_at = now()
  WHERE id = message_uuid
  AND sender_id != current_user_id;
  
  -- Update last read time for current user
  UPDATE conversation_participants
  SET last_read_time = now()
  WHERE conversation_id = message_conversation_id
  AND user_id = current_user_id;
  
  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to mark all messages in a conversation as read
CREATE OR REPLACE FUNCTION mark_conversation_read(conversation_uuid uuid)
RETURNS integer AS $$
DECLARE
  current_user_id uuid;
  updated_count integer;
BEGIN
  -- Get current user ID
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  -- Check if user is part of the conversation
  IF NOT EXISTS (
    SELECT 1 FROM conversation_participants
    WHERE conversation_id = conversation_uuid
    AND user_id = current_user_id
  ) THEN
    RAISE EXCEPTION 'User is not part of this conversation';
  END IF;
  
  -- Mark all messages as read
  UPDATE messages
  SET is_read = true,
      read_at = now()
  WHERE conversation_id = conversation_uuid
  AND sender_id != current_user_id
  AND is_read = false;
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  
  -- Update last read time for current user
  UPDATE conversation_participants
  SET last_read_time = now()
  WHERE conversation_id = conversation_uuid
  AND user_id = current_user_id;
  
  RETURN updated_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get unread message count
CREATE OR REPLACE FUNCTION get_unread_message_count()
RETURNS integer AS $$
DECLARE
  current_user_id uuid;
  unread_count integer;
BEGIN
  -- Get current user ID
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  SELECT COUNT(*)::integer INTO unread_count
  FROM messages m
  JOIN conversation_participants cp ON m.conversation_id = cp.conversation_id
  WHERE cp.user_id = current_user_id
  AND m.sender_id != current_user_id
  AND m.is_read = false;
  
  RETURN unread_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if a conversation exists between users
CREATE OR REPLACE FUNCTION get_conversation_between_users(other_user_id uuid)
RETURNS uuid AS $$
DECLARE
  current_user_id uuid;
  conversation_id uuid;
BEGIN
  -- Get current user ID
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  -- Find conversation between these users
  SELECT c.id INTO conversation_id
  FROM conversations c
  JOIN conversation_participants cp1 ON c.id = cp1.conversation_id AND cp1.user_id = current_user_id
  JOIN conversation_participants cp2 ON c.id = cp2.conversation_id AND cp2.user_id = other_user_id
  WHERE 
    -- Ensure it's a direct conversation (only 2 participants)
    (SELECT COUNT(*) FROM conversation_participants cp WHERE cp.conversation_id = c.id) = 2
  LIMIT 1;
  
  RETURN conversation_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add message type to notifications
DO $$
BEGIN
  -- Drop the existing constraint
  ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
  
  -- Add the new constraint with message type
  ALTER TABLE notifications ADD CONSTRAINT notifications_type_check 
  CHECK (type IN ('like', 'comment', 'follow', 'mention', 'connection_request', 'message'));
  
  -- Add conversation to entity_type
  ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_entity_type_check;
  
  -- Add the new constraint with conversation entity type
  ALTER TABLE notifications ADD CONSTRAINT notifications_entity_type_check 
  CHECK (entity_type IN ('post', 'comment', 'profile', 'conversation'));
END $$;

-- Create trigger function to update conversation on new message
CREATE OR REPLACE FUNCTION update_conversation_on_message()
RETURNS TRIGGER AS $$
BEGIN
  -- Update conversation last message and time
  UPDATE conversations
  SET last_message = NEW.content,
      last_message_time = NEW.created_at,
      updated_at = NEW.created_at
  WHERE id = NEW.conversation_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for updating conversation
CREATE TRIGGER update_conversation_trigger
  AFTER INSERT ON messages
  FOR EACH ROW
  EXECUTE FUNCTION update_conversation_on_message();

-- Create trigger function for updated_at
CREATE OR REPLACE FUNCTION update_conversations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for updated_at
CREATE TRIGGER update_conversations_updated_at_trigger
  BEFORE UPDATE ON conversations
  FOR EACH ROW
  EXECUTE FUNCTION update_conversations_updated_at();

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION create_conversation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION send_message(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_conversations(integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION get_conversation_messages(uuid, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION mark_message_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION mark_conversation_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION get_unread_message_count() TO authenticated;
GRANT EXECUTE ON FUNCTION get_conversation_between_users(uuid) TO authenticated;

-- Add helpful comments
COMMENT ON TABLE conversations IS 'Stores conversations between users';
COMMENT ON TABLE conversation_participants IS 'Stores participants in conversations';
COMMENT ON TABLE messages IS 'Stores messages sent in conversations';
COMMENT ON FUNCTION create_conversation(uuid) IS 'Creates a new conversation between the current user and another user';
COMMENT ON FUNCTION send_message(uuid, text) IS 'Sends a message in a conversation';
COMMENT ON FUNCTION get_user_conversations(integer, integer) IS 'Gets all conversations for the current user';
COMMENT ON FUNCTION get_conversation_messages(uuid, integer, integer) IS 'Gets messages for a conversation';
COMMENT ON FUNCTION mark_message_read(uuid) IS 'Marks a message as read';
COMMENT ON FUNCTION mark_conversation_read(uuid) IS 'Marks all messages in a conversation as read';
COMMENT ON FUNCTION get_unread_message_count() IS 'Gets the count of unread messages for the current user';
COMMENT ON FUNCTION get_conversation_between_users(uuid) IS 'Gets the conversation ID between the current user and another user';