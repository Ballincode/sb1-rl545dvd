/*
  # Fix Connection Request Acceptance and Notification

  1. Fixes
    - Fix the respond_to_connection_request function to properly handle notifications
    - Ensure notifications are properly created when connection requests are accepted
    - Fix duplicate notification issues with proper ON CONFLICT handling
    
  2. Improvements
    - Better error handling in connection request functions
    - Improved notification messages
    - Better transaction handling
*/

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
GRANT EXECUTE ON FUNCTION respond_to_connection_request(uuid, text) TO authenticated;