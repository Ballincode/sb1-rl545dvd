/*
  # Fix connection requests database column references

  1. Database Function Updates
    - Fix `get_pending_connection_requests` to use correct column `sports` instead of `sport`
    - Fix `get_user_notifications` to use correct column `sports` instead of `sport`
    - Update return types to match the actual database schema

  2. Column Reference Fixes
    - Change `p.sport` to `p.sports` in all RPC functions
    - Ensure proper array handling for sports column
*/

-- Fix get_pending_connection_requests function
CREATE OR REPLACE FUNCTION get_pending_connection_requests(target_user_id uuid)
RETURNS TABLE (
  request_id uuid,
  requester_id uuid,
  requester_name text,
  requester_username text,
  requester_avatar_url text,
  requester_sports text[],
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
    p.id as requester_id,
    p.name as requester_name,
    p.username as requester_username,
    p.avatar_url as requester_avatar_url,
    p.sports as requester_sports,
    p.verified as requester_verified,
    cr.created_at
  FROM connection_requests cr
  JOIN profiles p ON cr.requester_id = p.id
  WHERE cr.recipient_id = target_user_id 
    AND cr.status = 'pending'
  ORDER BY cr.created_at DESC;
END;
$$;

-- Fix get_user_notifications function
CREATE OR REPLACE FUNCTION get_user_notifications(target_user_id uuid)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  actor_id uuid,
  actor_name text,
  actor_username text,
  actor_avatar_url text,
  actor_sports text[],
  type text,
  entity_type text,
  entity_id text,
  message text,
  read boolean,
  created_at timestamptz
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    n.id,
    n.user_id,
    n.actor_id,
    p.name as actor_name,
    p.username as actor_username,
    p.avatar_url as actor_avatar_url,
    p.sports as actor_sports,
    n.type,
    n.entity_type,
    n.entity_id,
    n.message,
    n.read,
    n.created_at
  FROM notifications n
  JOIN profiles p ON n.actor_id = p.id
  WHERE n.user_id = target_user_id
  ORDER BY n.created_at DESC
  LIMIT 50;
END;
$$;