/*
  # Fix Connection Request Function

  1. Fixes
    - Fix the send_connection_request function to properly handle duplicate notifications
    - Use ON CONFLICT DO UPDATE instead of throwing an error
    - Ensure proper error handling for connection requests
    
  2. Changes
    - Update the send_connection_request function to handle duplicate notifications
    - Improve error messages for better debugging
    - Return more detailed information about the request status
*/

-- Drop the existing function
DROP FUNCTION IF EXISTS send_connection_request(uuid);

-- Recreate the function with proper handling of duplicate notifications
CREATE OR REPLACE FUNCTION send_connection_request(recipient_user_id uuid)
RETURNS TABLE(
  success boolean,
  request_id uuid,
  message text,
  is_duplicate boolean
) AS $$
DECLARE
  current_user_id uuid;
  new_request_id uuid;
  requester_name text;
  existing_request connection_requests%ROWTYPE;
BEGIN
  -- Get the current authenticated user
  current_user_id := auth.uid();
  
  -- Check if user is authenticated
  IF current_user_id IS NULL THEN
    RETURN QUERY SELECT 
      false, 
      NULL::uuid, 
      'User not authenticated'::text,
      false;
    RETURN;
  END IF;
  
  -- Check if trying to send request to self
  IF current_user_id = recipient_user_id THEN
    RETURN QUERY SELECT 
      false, 
      NULL::uuid, 
      'Cannot send connection request to yourself'::text,
      false;
    RETURN;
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
    RETURN QUERY SELECT 
      false, 
      NULL::uuid, 
      'Users are already connected'::text,
      false;
    RETURN;
  END IF;
  
  -- Check if there's already a pending request between these users
  SELECT * INTO existing_request
  FROM connection_requests cr
  WHERE ((cr.requester_id = current_user_id AND cr.recipient_id = recipient_user_id)
         OR (cr.requester_id = recipient_user_id AND cr.recipient_id = current_user_id))
    AND cr.status = 'pending';
    
  IF FOUND THEN
    -- Return the existing request info
    RETURN QUERY SELECT 
      false, 
      existing_request.id, 
      'Connection request already exists'::text,
      true;
    RETURN;
  END IF;
  
  -- Get requester name for notification
  SELECT p.name INTO requester_name
  FROM profiles p
  WHERE p.id = current_user_id;
  
  -- Insert the connection request
  INSERT INTO connection_requests (requester_id, recipient_id, status)
  VALUES (current_user_id, recipient_user_id, 'pending')
  RETURNING id INTO new_request_id;
  
  -- Create notification for the recipient with ON CONFLICT DO UPDATE
  -- This is the key fix - we update the notification instead of failing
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
      recipient_user_id,
      current_user_id,
      'connection_request',
      'profile',
      current_user_id,
      requester_name || ' sent you a connection request',
      false
    )
    ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
    DO UPDATE SET
      message = requester_name || ' sent you a connection request',
      read = false,
      created_at = now();
  EXCEPTION WHEN OTHERS THEN
    -- Log error but continue with the function
    RAISE NOTICE 'Error creating notification: %', SQLERRM;
  END;
  
  -- Return success
  RETURN QUERY SELECT 
    true, 
    new_request_id, 
    'Connection request sent successfully'::text,
    false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION send_connection_request(uuid) TO authenticated;