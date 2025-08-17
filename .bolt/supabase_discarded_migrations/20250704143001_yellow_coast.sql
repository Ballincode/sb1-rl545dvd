/*
  # Fix Connection Request Status and Notification System

  1. Improvements
    - Enhance get_connection_request_status to properly handle all connection states
    - Fix notification handling for connection requests
    - Ensure proper status tracking between users
    
  2. Changes
    - Update get_connection_request_status to check for mutual connections first
    - Add better error handling for connection request functions
    - Fix notification creation to handle duplicates properly
*/

-- Drop the existing function
DROP FUNCTION IF EXISTS get_connection_request_status(uuid);

-- Recreate the function with proper status tracking and connection checking
CREATE OR REPLACE FUNCTION get_connection_request_status(other_user_id uuid)
RETURNS TABLE(
  request_exists boolean,
  request_status text,
  is_requester boolean,
  request_id uuid
) AS $$
DECLARE
  current_user_id uuid;
BEGIN
  -- Get current user ID
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;
  
  -- First check if users are already connected (mutual connection)
  IF EXISTS (
    SELECT 1 FROM connections c1
    WHERE c1.follower_id = current_user_id AND c1.following_id = other_user_id
      AND EXISTS (
        SELECT 1 FROM connections c2
        WHERE c2.follower_id = other_user_id AND c2.following_id = current_user_id
      )
  ) THEN
    -- Users are already connected
    RETURN QUERY SELECT 
      true,
      'connected'::text,
      false,
      NULL::uuid;
    RETURN;
  END IF;
  
  -- Check for pending connection request
  RETURN QUERY
  SELECT 
    EXISTS(
      SELECT 1 FROM connection_requests cr
      WHERE ((cr.requester_id = current_user_id AND cr.recipient_id = other_user_id)
         OR (cr.requester_id = other_user_id AND cr.recipient_id = current_user_id))
      AND cr.status = 'pending'
    ) as request_exists,
    COALESCE(
      (SELECT cr.status FROM connection_requests cr
       WHERE ((cr.requester_id = current_user_id AND cr.recipient_id = other_user_id)
          OR (cr.requester_id = other_user_id AND cr.recipient_id = current_user_id))
       ORDER BY cr.created_at DESC LIMIT 1
      ), 'none'
    )::text as request_status,
    EXISTS(
      SELECT 1 FROM connection_requests cr
      WHERE cr.requester_id = current_user_id AND cr.recipient_id = other_user_id
      AND cr.status = 'pending'
    ) as is_requester,
    (SELECT cr.id FROM connection_requests cr
     WHERE ((cr.requester_id = current_user_id AND cr.recipient_id = other_user_id)
        OR (cr.requester_id = other_user_id AND cr.recipient_id = current_user_id))
     AND cr.status = 'pending'
     ORDER BY cr.created_at DESC LIMIT 1
    ) as request_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop the existing function
DROP FUNCTION IF EXISTS send_connection_request(uuid);

-- Recreate the function with better error handling and notification management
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
      true, -- Mark as success so UI shows "Requested"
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

-- Drop the existing function
DROP FUNCTION IF EXISTS respond_to_connection_request(uuid, text);

-- Recreate the function with proper notification handling
CREATE OR REPLACE FUNCTION respond_to_connection_request(
  request_id uuid,
  response text -- 'accepted' or 'declined'
)
RETURNS boolean AS $$
DECLARE
  request_record connection_requests%ROWTYPE;
  responder_id uuid;
  responder_name text;
  requester_name text;
  notification_message text;
  notification_id uuid;
BEGIN
  -- Get current user ID
  responder_id := auth.uid();
  
  -- Validate response
  IF response NOT IN ('accepted', 'declined') THEN
    RAISE EXCEPTION 'Invalid response. Must be "accepted" or "declined"';
  END IF;

  -- Get the request and verify user can respond
  SELECT * INTO request_record
  FROM connection_requests
  WHERE id = request_id AND recipient_id = responder_id AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Connection request not found or cannot be modified';
  END IF;

  -- Update request status
  UPDATE connection_requests
  SET status = response, updated_at = now()
  WHERE id = request_id;

  -- If accepted, create mutual connection
  IF response = 'accepted' THEN
    -- Create connection from requester to recipient
    INSERT INTO connections (follower_id, following_id)
    VALUES (request_record.requester_id, request_record.recipient_id)
    ON CONFLICT DO NOTHING;

    -- Create connection from recipient to requester (mutual follow)
    INSERT INTO connections (follower_id, following_id)
    VALUES (request_record.recipient_id, request_record.requester_id)
    ON CONFLICT DO NOTHING;
  END IF;

  -- Get responder name for notification
  SELECT name INTO responder_name
  FROM profiles
  WHERE id = responder_id;
  
  -- Get requester name for logging
  SELECT name INTO requester_name
  FROM profiles
  WHERE id = request_record.requester_id;

  -- Create notification message
  IF response = 'accepted' THEN
    notification_message := responder_name || ' accepted your connection request';
  ELSE
    notification_message := responder_name || ' declined your connection request';
  END IF;

  -- Create notification for requester with ON CONFLICT DO UPDATE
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
      request_record.requester_id,
      responder_id,
      'connection_request',
      'profile',
      responder_id,
      notification_message,
      false
    )
    ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
    DO UPDATE SET
      message = notification_message,
      read = false,
      created_at = now()
    RETURNING id INTO notification_id;
      
    -- Log successful notification
    RAISE NOTICE 'Notification % sent to % about connection request %', 
      notification_id, requester_name, response;
  EXCEPTION WHEN OTHERS THEN
    -- Log error but continue with the function
    RAISE NOTICE 'Error creating notification: %', SQLERRM;
  END;

  RETURN TRUE;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Error in respond_to_connection_request: %', SQLERRM;
  RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION get_connection_request_status(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION send_connection_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION respond_to_connection_request(uuid, text) TO authenticated;