/*
  # Fix send_connection_request function

  1. Database Functions
    - Fix ambiguous column reference in send_connection_request function
    - Properly qualify column references with table aliases

  2. Changes
    - Update the send_connection_request function to use qualified column names
    - Ensure no ambiguity in SQL queries within the function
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
    SELECT 1 FROM connections c
    WHERE (c.follower_id = current_user_id AND c.following_id = recipient_user_id)
       OR (c.follower_id = recipient_user_id AND c.following_id = current_user_id)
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
    'sent you a connection request'
  );
  
  RETURN request_id;
END;
$$;