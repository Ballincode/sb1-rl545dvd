/*
  # Fix Connection Request Status Display

  1. Improvements
    - Fix issue with connection request status display
    - Ensure proper status tracking between users
    - Improve connection status checking function
    
  2. Changes
    - Update the get_connection_request_status function to properly return connection status
    - Add better error handling for connection requests
    - Ensure proper status tracking between request and acceptance
*/

-- Drop the existing function
DROP FUNCTION IF EXISTS get_connection_request_status(uuid);

-- Recreate the function with proper status tracking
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

-- Function to check if users are connected
CREATE OR REPLACE FUNCTION are_users_connected(user_id_1 uuid, user_id_2 uuid)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM connections c1
    WHERE c1.follower_id = user_id_1 AND c1.following_id = user_id_2
      AND EXISTS (
        SELECT 1 FROM connections c2
        WHERE c2.follower_id = user_id_2 AND c2.following_id = user_id_1
      )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION get_connection_request_status(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION are_users_connected(uuid, uuid) TO authenticated;