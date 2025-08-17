/*
  # Fix respond_to_connection_request function

  1. Updates
    - Fix duplicate notification error by using INSERT ... ON CONFLICT DO NOTHING
    - Improve error handling for connection request responses
    - Ensure proper cleanup of connection requests

  2. Security
    - Maintains existing RLS policies
    - Proper authentication checks
*/

-- Drop and recreate the respond_to_connection_request function with better duplicate handling
DROP FUNCTION IF EXISTS respond_to_connection_request(uuid, text);

CREATE OR REPLACE FUNCTION respond_to_connection_request(
  request_id uuid,
  response text
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  request_record connection_requests%ROWTYPE;
  current_user_id uuid;
BEGIN
  -- Get current user
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;

  -- Get the connection request
  SELECT * INTO request_record
  FROM connection_requests
  WHERE id = request_id
    AND recipient_id = current_user_id
    AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Connection request not found or not authorized';
  END IF;

  -- Update the request status
  UPDATE connection_requests
  SET 
    status = response,
    updated_at = now()
  WHERE id = request_id;

  -- If accepted, create the connection
  IF response = 'accepted' THEN
    -- Insert connection (ignore if already exists)
    INSERT INTO connections (follower_id, following_id)
    VALUES (request_record.requester_id, request_record.recipient_id)
    ON CONFLICT (follower_id, following_id) DO NOTHING;

    -- Create mutual connection
    INSERT INTO connections (follower_id, following_id)
    VALUES (request_record.recipient_id, request_record.requester_id)
    ON CONFLICT (follower_id, following_id) DO NOTHING;

    -- Create notification for the requester (use ON CONFLICT DO NOTHING to avoid duplicates)
    INSERT INTO notifications (
      user_id,
      actor_id,
      type,
      entity_type,
      entity_id,
      message
    )
    VALUES (
      request_record.requester_id,
      current_user_id,
      'follow',
      'profile',
      current_user_id::text,
      'accepted your connection request'
    )
    ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) DO NOTHING;
  END IF;

  -- Delete the connection request after processing
  DELETE FROM connection_requests WHERE id = request_id;

  RETURN true;
EXCEPTION
  WHEN OTHERS THEN
    -- Log the error but don't fail the entire operation
    RAISE WARNING 'Error in respond_to_connection_request: %', SQLERRM;
    RETURN false;
END;
$$;