/*
  # Fix Connection Request Acceptance Notification

  1. Fixes
    - Fix the respond_to_connection_request function to properly handle notifications
    - Ensure notifications are sent when connection requests are accepted
    - Prevent duplicate notifications by using ON CONFLICT DO UPDATE
    
  2. Changes
    - Update the respond_to_connection_request function to return more detailed information
    - Improve error handling in the function
    - Fix notification creation when a request is accepted
*/

-- Drop the existing function
DROP FUNCTION IF EXISTS respond_to_connection_request(uuid, text);

-- Recreate the function with proper notification handling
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
  responder_id uuid;
  responder_name text;
  requester_name text;
  notification_message text;
BEGIN
  -- Get current user ID
  responder_id := auth.uid();
  
  -- Validate response
  IF response NOT IN ('accepted', 'declined') THEN
    RETURN QUERY SELECT false, 'Invalid response. Must be "accepted" or "declined"'::text, NULL::text;
    RETURN;
  END IF;

  -- Get the request and verify user can respond
  SELECT * INTO request_record
  FROM connection_requests
  WHERE id = request_id AND recipient_id = responder_id AND status = 'pending';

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
      created_at = now();
      
    -- Log successful notification
    RAISE NOTICE 'Notification sent to % about connection request %', requester_name, response;
  EXCEPTION WHEN OTHERS THEN
    -- Log error but continue with the function
    RAISE NOTICE 'Error creating notification: %', SQLERRM;
  END;

  -- Return success response
  RETURN QUERY SELECT 
    true, 
    CASE 
      WHEN response = 'accepted' THEN 'Connection request accepted'
      ELSE 'Connection request declined'
    END::text,
    response;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION respond_to_connection_request(uuid, text) TO authenticated;