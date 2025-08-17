/*
  # Fix Connection Request Function

  1. Fixes
    - Fix ambiguous column reference in send_connection_request function
    - Properly qualify all column references with table aliases
    - Ensure proper error handling
    
  2. Changes
    - Rewrite the send_connection_request function with proper column qualification
    - Fix SQL query syntax for checking existing connections
    - Improve error messages for better debugging
*/

-- Drop the existing function if it exists
DROP FUNCTION IF EXISTS send_connection_request(uuid);

-- Recreate the function with proper column qualification
CREATE OR REPLACE FUNCTION send_connection_request(recipient_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_user_id uuid;
  request_id uuid;
  requester_name text;
BEGIN
  -- Get the current authenticated user
  current_user_id := auth.uid();
  
  -- Check if user is authenticated
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  -- Check if trying to send request to self
  IF current_user_id = recipient_user_id THEN
    RAISE EXCEPTION 'Cannot send connection request to yourself';
  END IF;
  
  -- Check if users are already connected
  IF EXISTS (
    SELECT 1 FROM connections c1
    WHERE c1.follower_id = current_user_id AND c1.following_id = recipient_user_id
      AND EXISTS (
        SELECT 1 FROM connections c2
        WHERE c2.follower_id = recipient_user_id AND c2.following_id = current_user_id
      )
  ) THEN
    RAISE EXCEPTION 'Users are already connected';
  END IF;
  
  -- Check if there's already a pending request between these users
  IF EXISTS (
    SELECT 1 FROM connection_requests cr
    WHERE ((cr.requester_id = current_user_id AND cr.recipient_id = recipient_user_id)
           OR (cr.requester_id = recipient_user_id AND cr.recipient_id = current_user_id))
      AND cr.status = 'pending'
  ) THEN
    RAISE EXCEPTION 'Connection request already exists';
  END IF;
  
  -- Get requester name for notification
  SELECT p.name INTO requester_name
  FROM profiles p
  WHERE p.id = current_user_id;
  
  -- Insert the connection request
  INSERT INTO connection_requests (requester_id, recipient_id, status)
  VALUES (current_user_id, recipient_user_id, 'pending')
  RETURNING id INTO request_id;
  
  -- Create notification for the recipient
  INSERT INTO notifications (
    user_id,
    actor_id,
    type,
    entity_type,
    entity_id,
    message
  )
  VALUES (
    recipient_user_id,
    current_user_id,
    'connection_request',
    'profile',
    current_user_id,
    requester_name || ' sent you a connection request'
  );
  
  RETURN request_id;
END;
$$;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION send_connection_request(uuid) TO authenticated;