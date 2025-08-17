/*
  # Fix sport column reference in notifications

  1. Updates
    - Fix get_user_notifications function to reference correct sports column
    - Update any other functions that reference the incorrect sport column

  2. Changes
    - Change p.sport to p.sports in notification functions
    - Ensure consistency with profiles table schema
*/

-- Drop and recreate the get_user_notifications function with correct column reference
DROP FUNCTION IF EXISTS get_user_notifications(uuid, integer, integer);

CREATE OR REPLACE FUNCTION get_user_notifications(
  user_uuid uuid,
  limit_count integer DEFAULT 50,
  offset_count integer DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  type text,
  entity_type text,
  entity_id text,
  message text,
  read boolean,
  created_at timestamptz,
  actor_id uuid,
  actor_name text,
  actor_avatar_url text,
  actor_sports text[],
  actor_position text,
  actor_verified boolean
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    n.id,
    n.type,
    n.entity_type,
    n.entity_id,
    n.message,
    n.read,
    n.created_at,
    n.actor_id,
    p.name as actor_name,
    p.avatar_url as actor_avatar_url,
    p.sports as actor_sports,
    p.position as actor_position,
    p.verified as actor_verified
  FROM notifications n
  LEFT JOIN profiles p ON n.actor_id = p.id
  WHERE n.user_id = user_uuid
  ORDER BY n.created_at DESC
  LIMIT limit_count
  OFFSET offset_count;
END;
$$;

-- Also fix get_unread_notification_count if it has the same issue
DROP FUNCTION IF EXISTS get_unread_notification_count(uuid);

CREATE OR REPLACE FUNCTION get_unread_notification_count(
  user_uuid uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  unread_count integer;
BEGIN
  SELECT COUNT(*)::integer
  INTO unread_count
  FROM notifications
  WHERE user_id = user_uuid AND read = false;
  
  RETURN COALESCE(unread_count, 0);
END;
$$;

-- Fix get_pending_connection_requests function if it exists and has the same issue
DROP FUNCTION IF EXISTS get_pending_connection_requests();

CREATE OR REPLACE FUNCTION get_pending_connection_requests()
RETURNS TABLE (
  request_id uuid,
  requester_id uuid,
  requester_name text,
  requester_avatar_url text,
  requester_sports text[],
  requester_sport text,
  requester_verified boolean,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    cr.id as request_id,
    cr.requester_id,
    p.name as requester_name,
    p.avatar_url as requester_avatar_url,
    p.sports as requester_sports,
    CASE 
      WHEN array_length(p.sports, 1) > 0 THEN p.sports[1]
      ELSE 'N/A'
    END as requester_sport,
    p.verified as requester_verified,
    cr.created_at
  FROM connection_requests cr
  LEFT JOIN profiles p ON cr.requester_id = p.id
  WHERE cr.recipient_id = uid() 
    AND cr.status = 'pending'
  ORDER BY cr.created_at DESC;
END;
$$;