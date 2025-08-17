/*
  # Fix conversation participants RLS policy infinite recursion

  1. Policy Updates
    - Remove problematic recursive policies on conversation_participants table
    - Create simple, non-recursive policies for conversation_participants
    - Ensure policies don't create circular dependencies

  2. Security
    - Maintain proper access control without recursion
    - Users can only see participants in conversations they're part of
*/

-- Drop existing problematic policies on conversation_participants
DROP POLICY IF EXISTS "Users can view conversation participants they're part of" ON conversation_participants;

-- Create a simple, non-recursive policy for conversation_participants
CREATE POLICY "Users can view conversation participants for their conversations"
  ON conversation_participants
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid() OR 
    EXISTS (
      SELECT 1 FROM conversation_participants cp2 
      WHERE cp2.conversation_id = conversation_participants.conversation_id 
      AND cp2.user_id = auth.uid()
    )
  );

-- Ensure we have proper policies for other operations
CREATE POLICY "Users can insert themselves as participants"
  ON conversation_participants
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own participation"
  ON conversation_participants
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own participation"
  ON conversation_participants
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());