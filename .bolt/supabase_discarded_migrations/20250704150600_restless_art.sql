/*
  # Fix Connection Request State Persistence

  1. Improvements
    - Fix issue with connection request state not persisting when viewing a profile again
    - Ensure proper tracking of connection request status between users
    - Improve error handling for connection requests
    
  2. Changes
    - Update get_connection_request_status function to properly track all request states
    - Ensure send_connection_request function properly handles duplicates
    - Fix notification creation to prevent duplicate key errors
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
  request_record record;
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
  
  -- Check for any connection request between these users (pending, accepted, or declined)
  -- This is the key fix - we're checking for ALL request states, not just pending
  SELECT 
    cr.id, 
    cr.status, 
    cr.requester_id = current_user_id AS is_requester
  INTO request_record
  FROM connection_requests cr
  WHERE ((cr.requester_id = current_user_id AND cr.recipient_id = other_user_id)
     OR (cr.requester_id = other_user_id AND cr.recipient_id = current_user_id))
  ORDER BY 
    -- Prioritize pending requests
    CASE WHEN cr.status = 'pending' THEN 0 ELSE 1 END,
    -- Then by most recent
    cr.created_at DESC
  LIMIT 1;
  
  IF FOUND THEN
    -- Return the request info
    RETURN QUERY SELECT 
      true,
      request_record.status,
      request_record.is_requester,
      request_record.id;
  ELSE
    -- No request found
    RETURN QUERY SELECT 
      false,
      'none'::text,
      false,
      NULL::uuid;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop the existing function
DROP FUNCTION IF EXISTS send_connection_request(uuid);

-- Recreate the function with better error handling and notification management
CREATE OR REPLACE FUNCTION send_connection_request(recipient_user_id uuid)
RETURNS TABLE(
  success boolean,
  isDuplicate boolean,
  requestId uuid,
  error text
) AS $$
DECLARE
  current_user_id uuid;
  new_request_id uuid;
  requester_name text;
  existing_request record;
BEGIN
  -- Get the current authenticated user
  current_user_id := auth.uid();
  
  -- Check if user is authenticated
  IF current_user_id IS NULL THEN
    RETURN QUERY SELECT 
      false, 
      false,
      NULL::uuid, 
      'User not authenticated'::text;
    RETURN;
  END IF;
  
  -- Check if trying to send request to self
  IF current_user_id = recipient_user_id THEN
    RETURN QUERY SELECT 
      false, 
      false,
      NULL::uuid, 
      'Cannot send connection request to yourself'::text;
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
      false,
      NULL::uuid, 
      'Users are already connected'::text;
    RETURN;
  END IF;
  
  -- Check if there's already a pending request between these users
  SELECT 
    cr.id,
    cr.status,
    cr.requester_id = current_user_id AS is_requester
  INTO existing_request
  FROM connection_requests cr
  WHERE ((cr.requester_id = current_user_id AND cr.recipient_id = recipient_user_id)
         OR (cr.requester_id = recipient_user_id AND cr.recipient_id = current_user_id))
  ORDER BY cr.created_at DESC
  LIMIT 1;
    
  IF FOUND AND existing_request.status = 'pending' THEN
    -- Return the existing request info
    RETURN QUERY SELECT 
      true, -- Mark as success so UI shows "Requested" 
      true,
      existing_request.id, 
      'Connection request already exists'::text;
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
    false,
    new_request_id, 
    'Connection request sent successfully'::text;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION get_connection_request_status(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION send_connection_request(uuid) TO authenticated;