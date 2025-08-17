/*
  # Enhanced Connection Request System

  1. Functions for Connection Requests
    - Drop and recreate functions with proper return types
    - Enhanced connection request management
    - Better error handling and status tracking
    
  2. Connection Status Checking
    - Check if users are connected
    - Check connection request status
    - Validate request permissions
    
  3. Request Management
    - Send connection requests
    - Accept/decline requests
    - Get pending requests with full details
    
  4. Security
    - All functions use SECURITY DEFINER
    - Proper authentication checks
    - Prevent duplicate requests and self-requests
*/

-- Drop existing functions to avoid return type conflicts
DROP FUNCTION IF EXISTS get_connection_request_status(uuid);
DROP FUNCTION IF EXISTS are_users_connected(uuid, uuid);
DROP FUNCTION IF EXISTS send_connection_request(uuid);
DROP FUNCTION IF EXISTS get_pending_connection_requests();
DROP FUNCTION IF EXISTS respond_to_connection_request(uuid, text);
DROP FUNCTION IF EXISTS is_connection_request_pending(uuid, uuid);

-- Function to get connection request status between users with more details
CREATE OR REPLACE FUNCTION get_connection_request_status(other_user_id uuid)
RETURNS TABLE(
  request_exists boolean,
  request_status text,
  is_requester boolean,
  request_id uuid,
  created_at timestamptz
) AS $$
DECLARE
  request_record connection_requests%ROWTYPE;
BEGIN
  -- Try to find existing request
  SELECT * INTO request_record
  FROM connection_requests cr
  WHERE (cr.requester_id = auth.uid() AND cr.recipient_id = other_user_id)
     OR (cr.requester_id = other_user_id AND cr.recipient_id = auth.uid())
  ORDER BY cr.created_at DESC
  LIMIT 1;
  
  -- If request found, return its details
  IF FOUND THEN
    RETURN QUERY SELECT 
      true,
      request_record.status,
      request_record.requester_id = auth.uid(),
      request_record.id,
      request_record.created_at;
  ELSE
    -- If no request found, return default values
    RETURN QUERY SELECT 
      false,
      'none'::text,
      false,
      null::uuid,
      null::timestamptz;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if users are already connected
CREATE OR REPLACE FUNCTION are_users_connected(user_id_1 uuid, user_id_2 uuid)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM connections 
    WHERE (follower_id = user_id_1 AND following_id = user_id_2)
      AND EXISTS (
        SELECT 1 FROM connections 
        WHERE follower_id = user_id_2 AND following_id = user_id_1
      )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Enhanced function to send a connection request with better error handling
CREATE OR REPLACE FUNCTION send_connection_request(recipient_user_id uuid)
RETURNS TABLE(
  request_id uuid,
  status text,
  message text
) AS $$
DECLARE
  requester_id uuid;
  requester_name text;
  request_record uuid;
  are_connected boolean;
  existing_request connection_requests%ROWTYPE;
BEGIN
  -- Get current user
  requester_id := auth.uid();
  
  IF requester_id IS NULL THEN
    RETURN QUERY SELECT NULL::uuid, 'error'::text, 'Not authenticated'::text;
    RETURN;
  END IF;
  
  -- Check if users are the same
  IF requester_id = recipient_user_id THEN
    RETURN QUERY SELECT NULL::uuid, 'error'::text, 'Cannot send request to yourself'::text;
    RETURN;
  END IF;
  
  -- Check if users are already connected
  SELECT are_users_connected(requester_id, recipient_user_id) INTO are_connected;
  
  IF are_connected THEN
    RETURN QUERY SELECT NULL::uuid, 'error'::text, 'Users are already connected'::text;
    RETURN;
  END IF;
  
  -- Check if request already exists
  SELECT * INTO existing_request 
  FROM connection_requests 
  WHERE (requester_id = auth.uid() AND recipient_id = recipient_user_id)
     OR (requester_id = recipient_user_id AND recipient_id = auth.uid());
  
  IF existing_request IS NOT NULL THEN
    IF existing_request.requester_id = auth.uid() THEN
      RETURN QUERY SELECT existing_request.id, existing_request.status, 'Request already sent'::text;
    ELSE
      RETURN QUERY SELECT existing_request.id, existing_request.status, 'Request already received'::text;
    END IF;
    RETURN;
  END IF;

  -- Get requester name for notification
  SELECT name INTO requester_name
  FROM profiles
  WHERE id = requester_id;

  -- Insert connection request
  INSERT INTO connection_requests (requester_id, recipient_id)
  VALUES (requester_id, recipient_user_id)
  RETURNING id INTO request_record;

  -- Create notification
  PERFORM create_notification(
    recipient_user_id,
    requester_id,
    'connection_request',
    'profile',
    requester_id,
    requester_name || ' sent you a connection request'
  );

  RETURN QUERY SELECT request_record, 'pending'::text, 'Request sent successfully'::text;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Enhanced function to get pending connection requests with more details
CREATE OR REPLACE FUNCTION get_pending_connection_requests()
RETURNS TABLE(
  request_id uuid,
  requester_id uuid,
  requester_name text,
  requester_avatar_url text,
  requester_sport text,
  requester_position text,
  requester_verified boolean,
  created_at timestamptz
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    cr.id,
    cr.requester_id,
    p.name,
    p.avatar_url,
    p.sport,
    p."position", -- Quote the reserved keyword
    p.verified,
    cr.created_at
  FROM connection_requests cr
  JOIN profiles p ON p.id = cr.requester_id
  WHERE cr.recipient_id = auth.uid() 
    AND cr.status = 'pending'
  ORDER BY cr.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Enhanced function to respond to a connection request with better feedback
CREATE OR REPLACE FUNCTION respond_to_connection_request(
  request_id uuid,
  response text -- 'accepted' or 'declined'
)
RETURNS TABLE(
  success boolean,
  message text,
  status text
) AS $$
DECLARE
  request_record connection_requests%ROWTYPE;
  responder_name text;
BEGIN
  -- Validate response
  IF response NOT IN ('accepted', 'declined') THEN
    RETURN QUERY SELECT false, 'Invalid response. Must be "accepted" or "declined"'::text, NULL::text;
    RETURN;
  END IF;

  -- Get the request and verify user can respond
  SELECT * INTO request_record
  FROM connection_requests
  WHERE id = request_id AND recipient_id = auth.uid() AND status = 'pending';

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'Connection request not found or cannot be modified'::text, NULL::text;
    RETURN;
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
  WHERE id = auth.uid();

  -- Create notification for requester
  PERFORM create_notification(
    request_record.requester_id,
    auth.uid(),
    'connection_request',
    'profile',
    auth.uid(),
    CASE 
      WHEN response = 'accepted' THEN responder_name || ' accepted your connection request'
      ELSE responder_name || ' declined your connection request'
    END
  );

  RETURN QUERY SELECT true, 
    CASE 
      WHEN response = 'accepted' THEN 'Connection request accepted'
      ELSE 'Connection request declined'
    END::text,
    response;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if a connection request is pending
CREATE OR REPLACE FUNCTION is_connection_request_pending(user_id_1 uuid, user_id_2 uuid)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM connection_requests 
    WHERE ((requester_id = user_id_1 AND recipient_id = user_id_2)
        OR (requester_id = user_id_2 AND recipient_id = user_id_1))
      AND status = 'pending'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION get_connection_request_status(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION are_users_connected(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION send_connection_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION get_pending_connection_requests() TO authenticated;
GRANT EXECUTE ON FUNCTION respond_to_connection_request(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION is_connection_request_pending(uuid, uuid) TO authenticated;