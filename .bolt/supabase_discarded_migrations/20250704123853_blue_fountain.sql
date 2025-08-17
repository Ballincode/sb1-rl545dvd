/*
  # Add Connection Request System

  1. New Tables
    - `connection_requests`
      - `id` (uuid, primary key)
      - `requester_id` (uuid, references profiles.id)
      - `recipient_id` (uuid, references profiles.id)
      - `status` (text) - 'pending', 'accepted', 'declined'
      - `created_at` (timestamp)
      - `updated_at` (timestamp)
      - Unique constraint on (requester_id, recipient_id)
      - Check constraint to prevent self-requests

  2. Database Functions
    - `send_connection_request` - Send a connection request
    - `respond_to_connection_request` - Accept or decline a request
    - `get_connection_request_status` - Check request status between users
    - `notify_connection_request` - Create notification for requests

  3. Security
    - Enable RLS on connection_requests table
    - Users can send requests to others
    - Users can view and respond to their own requests

  4. Notifications Integration
    - Add 'connection_request' type to notifications
    - Automatically create notifications when requests are sent
    - Update notifications when requests are accepted/declined
*/

-- Create connection_requests table
CREATE TABLE IF NOT EXISTS connection_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  recipient_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(requester_id, recipient_id),
  CHECK (requester_id != recipient_id) -- Users cannot request themselves
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS connection_requests_requester_id_idx ON connection_requests(requester_id);
CREATE INDEX IF NOT EXISTS connection_requests_recipient_id_idx ON connection_requests(recipient_id);
CREATE INDEX IF NOT EXISTS connection_requests_status_idx ON connection_requests(status);
CREATE INDEX IF NOT EXISTS connection_requests_created_at_idx ON connection_requests(created_at DESC);

-- Enable Row Level Security
ALTER TABLE connection_requests ENABLE ROW LEVEL SECURITY;

-- Connection requests policies
CREATE POLICY "Users can view requests they sent or received"
  ON connection_requests FOR SELECT
  USING (auth.uid() = requester_id OR auth.uid() = recipient_id);

CREATE POLICY "Users can send connection requests"
  ON connection_requests FOR INSERT
  WITH CHECK (auth.uid() = requester_id);

CREATE POLICY "Users can update requests they received"
  ON connection_requests FOR UPDATE
  USING (auth.uid() = recipient_id);

-- Add connection_request to notifications type check
DO $$
BEGIN
  -- Drop the existing constraint
  ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
  
  -- Add the new constraint with connection_request
  ALTER TABLE notifications ADD CONSTRAINT notifications_type_check 
  CHECK (type IN ('like', 'comment', 'follow', 'mention', 'connection_request'));
END $$;

-- Function to send a connection request
CREATE OR REPLACE FUNCTION send_connection_request(recipient_user_id uuid)
RETURNS uuid AS $$
DECLARE
  request_id uuid;
  requester_name text;
BEGIN
  -- Check if users are already connected
  IF EXISTS (
    SELECT 1 FROM connections 
    WHERE (follower_id = auth.uid() AND following_id = recipient_user_id)
       OR (follower_id = recipient_user_id AND following_id = auth.uid())
  ) THEN
    RAISE EXCEPTION 'Users are already connected';
  END IF;

  -- Check if request already exists
  IF EXISTS (
    SELECT 1 FROM connection_requests 
    WHERE requester_id = auth.uid() AND recipient_id = recipient_user_id
  ) THEN
    RAISE EXCEPTION 'Connection request already sent';
  END IF;

  -- Insert connection request
  INSERT INTO connection_requests (requester_id, recipient_id)
  VALUES (auth.uid(), recipient_user_id)
  RETURNING id INTO request_id;

  -- Get requester name for notification
  SELECT name INTO requester_name
  FROM profiles
  WHERE id = auth.uid();

  -- Create notification
  PERFORM create_notification(
    recipient_user_id,
    auth.uid(),
    'connection_request',
    'profile',
    auth.uid(),
    requester_name || ' sent you a connection request'
  );

  RETURN request_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to respond to a connection request
CREATE OR REPLACE FUNCTION respond_to_connection_request(
  request_id uuid,
  response text -- 'accepted' or 'declined'
)
RETURNS boolean AS $$
DECLARE
  request_record connection_requests%ROWTYPE;
  responder_name text;
BEGIN
  -- Validate response
  IF response NOT IN ('accepted', 'declined') THEN
    RAISE EXCEPTION 'Invalid response. Must be "accepted" or "declined"';
  END IF;

  -- Get the request and verify user can respond
  SELECT * INTO request_record
  FROM connection_requests
  WHERE id = request_id AND recipient_id = auth.uid() AND status = 'pending';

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

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get connection request status between two users
CREATE OR REPLACE FUNCTION get_connection_request_status(other_user_id uuid)
RETURNS TABLE(
  request_exists boolean,
  request_status text,
  is_requester boolean,
  request_id uuid
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    EXISTS(
      SELECT 1 FROM connection_requests cr
      WHERE (cr.requester_id = auth.uid() AND cr.recipient_id = other_user_id)
         OR (cr.requester_id = other_user_id AND cr.recipient_id = auth.uid())
    ) as request_exists,
    COALESCE(cr.status, 'none') as request_status,
    COALESCE(cr.requester_id = auth.uid(), false) as is_requester,
    cr.id as request_id
  FROM connection_requests cr
  WHERE (cr.requester_id = auth.uid() AND cr.recipient_id = other_user_id)
     OR (cr.requester_id = other_user_id AND cr.recipient_id = auth.uid())
  ORDER BY cr.created_at DESC
  LIMIT 1;
  
  -- If no request found, return default values
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'none'::text, false, null::uuid;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get pending connection requests for a user
CREATE OR REPLACE FUNCTION get_pending_connection_requests()
RETURNS TABLE(
  request_id uuid,
  requester_id uuid,
  requester_name text,
  requester_avatar_url text,
  requester_sport text,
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
    p.verified,
    cr.created_at
  FROM connection_requests cr
  JOIN profiles p ON p.id = cr.requester_id
  WHERE cr.recipient_id = auth.uid() 
    AND cr.status = 'pending'
  ORDER BY cr.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for updated_at
CREATE TRIGGER update_connection_requests_updated_at
  BEFORE UPDATE ON connection_requests
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION send_connection_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION respond_to_connection_request(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION get_connection_request_status(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION get_pending_connection_requests() TO authenticated;

-- Add helpful comments
COMMENT ON TABLE connection_requests IS 'Stores connection requests between users before they become mutual connections';
COMMENT ON FUNCTION send_connection_request(uuid) IS 'Send a connection request to another user';
COMMENT ON FUNCTION respond_to_connection_request(uuid, text) IS 'Accept or decline a connection request';
COMMENT ON FUNCTION get_connection_request_status(uuid) IS 'Get the status of connection request between current user and another user';
COMMENT ON FUNCTION get_pending_connection_requests() IS 'Get all pending connection requests for the current user';