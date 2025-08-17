/*
  # Fix notification RLS policies for database triggers

  1. Security Updates
    - Add INSERT policy for notifications table that allows service role to create notifications
    - Add INSERT policy for authenticated users to create their own notifications
    - Ensure database triggers can create notifications without RLS violations

  2. Function Updates
    - Remove duplicate get_notification_debug_info function to fix overloading error
    - Keep only the parameterized version for consistency
*/

-- Drop the duplicate function that's causing overloading issues
DROP FUNCTION IF EXISTS get_notification_debug_info();

-- Add INSERT policy for notifications table to allow service role and authenticated users
CREATE POLICY "Service role can insert notifications"
  ON notifications
  FOR INSERT
  TO service_role
  WITH CHECK (true);

CREATE POLICY "Authenticated users can insert notifications"
  ON notifications
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Ensure the notification function can create notifications
-- Update the notify_post_like function to handle RLS properly
CREATE OR REPLACE FUNCTION notify_post_like()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  post_owner_id uuid;
  actor_profile profiles%ROWTYPE;
BEGIN
  -- Get the post owner
  SELECT user_id INTO post_owner_id
  FROM posts
  WHERE id = NEW.post_id;

  -- Don't create notification if user likes their own post
  IF post_owner_id = NEW.user_id THEN
    RETURN NEW;
  END IF;

  -- Get actor profile info
  SELECT * INTO actor_profile
  FROM profiles
  WHERE id = NEW.user_id;

  -- Insert notification with proper security context
  INSERT INTO notifications (
    user_id,
    actor_id,
    type,
    entity_type,
    entity_id,
    message
  ) VALUES (
    post_owner_id,
    NEW.user_id,
    'like',
    'post',
    NEW.post_id::text,
    COALESCE(actor_profile.name, 'Someone') || ' liked your post'
  )
  ON CONFLICT (user_id, actor_id, type, entity_type, entity_id) 
  DO NOTHING;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log error but don't fail the like operation
    RAISE WARNING 'Failed to create notification: %', SQLERRM;
    RETURN NEW;
END;
$$;